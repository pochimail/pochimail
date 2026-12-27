import { createInMemorySecretStore } from "@pochimail/accounts/testing/in-memory-secret-store";
import { AiUnavailable } from "@pochimail/classification/errors";
import type { EmailType } from "@pochimail/classification/model/email-type";
import { createGroundTruthClassifier } from "@pochimail/classification/testing/ground-truth-classifier";
import { AuthExpired, type ProviderError, RateLimited } from "@pochimail/kernel/errors";
import { err } from "@pochimail/kernel/result";
import { registerContract } from "@pochimail/kernel/testing/contract";
import { createFakeClock } from "../fake-clock.ts";
import { createInMemoryUnitOfWork } from "../in-memory-store.ts";
import { mailProviderChecks } from "../mail-provider-contract.ts";
import { runSyncContract } from "../sync-contract.ts";
import { asDelivered, connectImap, createImapHarness } from "./imap-harness.ts";

async function makeProvider() {
  const { server, deps } = await createImapHarness({ pageSize: 2 });
  const { provider, remember } = asDelivered(await connectImap(deps));
  return {
    server,
    provider,
    deliver: (...messages: Parameters<typeof server.add>[0][]) => {
      for (const message of messages) {
        remember(message);
        server.add(message);
      }
    },
  };
}

// Guards: the IMAP adapter drifting from the provider contract. The applyCommands check needs
// archive and unsubscribe, which this read-only adapter does not have yet.
registerContract(
  "MailProvider contract (read side)",
  mailProviderChecks.filter((c) => !c.name.startsWith("applyCommands")),
  makeProvider,
);

// Guards: the IMAP adapter drifting from the sync contract every adapter must meet.
runSyncContract(async () => {
  const { server, provider, deliver } = await makeProvider();
  const store = createInMemoryUnitOfWork();
  const labels = new Map<string, EmailType>();
  const classifier = createGroundTruthClassifier(labels);
  let failure: ProviderError | undefined;
  let next = 0;
  return {
    uow: store.uow,
    secrets: createInMemorySecretStore(),
    // The retry time is the workflow's input here; the server's own throttling is tested below.
    provider: {
      ...provider,
      sync: async (cursor, signal) => {
        const injected = failure;
        failure = undefined;
        return injected ? err(injected) : provider.sync(cursor, signal);
      },
    },
    clock: createFakeClock(),
    ids: { next: (prefix) => `${prefix}_${++next}` },
    labels,
    classifier,
    makeClassifierUnavailable: () => classifier.faults.failWith(new AiUnavailable(), { times: 1 }),
    deliver,
    setBody: () => undefined,
    failNextSync: (error) => {
      if (error instanceof RateLimited || error instanceof AuthExpired) failure = error;
      else server.failNext("EXAMINE", "drop");
    },
    snapshot: store.snapshot,
    committedOutbox: store.committedOutbox,
  };
});
