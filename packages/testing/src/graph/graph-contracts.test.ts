import { createInMemorySecretStore } from "@pochimail/accounts/testing/in-memory-secret-store";
import { AiUnavailable } from "@pochimail/classification/errors";
import type { EmailType } from "@pochimail/classification/model/email-type";
import { createGroundTruthClassifier } from "@pochimail/classification/testing/ground-truth-classifier";
import { AuthExpired, type ProviderError, RateLimited } from "@pochimail/kernel/errors";
import { ok } from "@pochimail/kernel/result";
import { registerContract } from "@pochimail/kernel/testing/contract";
import type { IncomingMessage } from "@pochimail/mailbox/model/message";
import type { MailProvider } from "@pochimail/workflows/ports/mail-provider";
import { createInMemoryUnitOfWork } from "../in-memory-store.ts";
import { mailProviderChecks } from "../mail-provider-contract.ts";
import { runSyncContract } from "../sync-contract.ts";
import { createGraphHarness } from "./graph-harness.ts";

// Guards: the Graph adapter drifting from the read side of the provider contract every adapter meets.
registerContract(
  "MailProvider read contract",
  // Actions are not part of this adapter yet.
  mailProviderChecks.filter((c) => !c.name.startsWith("applyCommands")),
  () => {
    const { provider, deliver } = createGraphHarness({ pageSize: 2 });
    return { provider, deliver };
  },
);

// Guards: a Graph account connecting, syncing or failing differently from what the use cases expect.
runSyncContract(() => {
  const { provider, server, clock, deliver } = createGraphHarness({ pageSize: 2 });
  const owners = new Map<string, Pick<IncomingMessage, "workspaceId" | "accountId">>();
  const store = createInMemoryUnitOfWork();
  const labels = new Map<string, EmailType>();
  const classifier = createGroundTruthClassifier(labels);
  // The contract delivers mail of several accounts through one provider.
  const owned: MailProvider = {
    ...provider,
    sync: async (cursor, signal) => {
      const batch = await provider.sync(cursor, signal);
      if (!batch.ok) return batch;
      const messages = batch.value.messages.map((m) => ({ ...m, ...owners.get(m.id) }));
      return ok({ ...batch.value, messages });
    },
  };
  let next = 0;
  return {
    uow: store.uow,
    secrets: createInMemorySecretStore(),
    provider: owned,
    clock,
    ids: { next: (prefix) => `${prefix}_${++next}` },
    labels,
    classifier,
    makeClassifierUnavailable: () => classifier.faults.failWith(new AiUnavailable(), { times: 1 }),
    deliver: (...messages) => {
      for (const m of messages)
        owners.set(m.id, { workspaceId: m.workspaceId, accountId: m.accountId });
      deliver(...messages);
    },
    setBody: (id, body) => server.setBody(id, body),
    failNextSync: (error: ProviderError) => {
      if (error instanceof RateLimited) {
        server.failNext(429, { retryAfter: String((error.retryAfterMs ?? 1000) / 1000) });
      } else if (error instanceof AuthExpired) server.failNext(401, { times: 2 });
      else server.failNext(500);
    },
    snapshot: store.snapshot,
    committedOutbox: store.committedOutbox,
  };
});
