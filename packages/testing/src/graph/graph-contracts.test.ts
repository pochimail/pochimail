import { createInMemorySecretStore } from "@pochimail/accounts/testing/in-memory-secret-store";
import { AiUnavailable } from "@pochimail/classification/errors";
import type { EmailType } from "@pochimail/classification/model/email-type";
import { createGroundTruthClassifier } from "@pochimail/classification/testing/ground-truth-classifier";
import { attachmentSourceContract } from "@pochimail/documents/testing/attachment-source-contract";
import { AuthExpired, type ProviderError, RateLimited } from "@pochimail/kernel/errors";
import { ok } from "@pochimail/kernel/result";
import type { IncomingMessage } from "@pochimail/mailbox/model/message";
import { mailHistoryContract } from "@pochimail/mailbox/testing/mail-history-contract";
import type { MailProvider } from "@pochimail/workflows/ports/mail-provider";
import { ACCOUNT_1, makeIncomingMessage } from "../fixtures.ts";
import { createInMemoryUnitOfWork } from "../in-memory-store.ts";
import {
  mailAccountsContract,
  mailChangesContract,
  mailLabelContract,
  mailProviderContract,
  mailScopeContract,
  mailSenderContract,
  mailSizeContract,
  mailUndoContract,
} from "../mail-provider-contract.ts";
import { runSyncContract } from "../sync-contract.ts";
import { createGraphHarness } from "./graph-harness.ts";

// Guards: the Graph adapter drifting from the provider contract every adapter meets.
mailProviderContract(() => {
  const { provider, deliver } = createGraphHarness({ pageSize: 2 });
  return { provider, deliver };
});

// Guards: Graph's undo dropping mail into the Inbox.
mailUndoContract(() => {
  const { provider, server, deliver } = createGraphHarness();
  return { provider, deliver, placeOf: (id) => server.folderOf(id) };
});

// Guards: an account whose mail has no size, so it shows no space figure.
// Guards: a company's mail listed short, or a row that opens nothing.
mailSenderContract(() => {
  const { provider, deliver } = createGraphHarness({ pageSize: 2 });
  return { provider, deliver };
});

mailSizeContract(() => {
  const { provider, deliver } = createGraphHarness();
  return { provider, deliver };
});

// Guards: Outlook mail changed elsewhere staying as it was.
mailChangesContract(() => {
  const { provider, server, deliver } = createGraphHarness();
  const elsewhere = {
    archive: (id: string) => server.move(id, "archive"),
    trash: (id: string) => server.move(id, "deleteditems"),
    delete: (id: string) => server.delete(id),
    read: (id: string) => server.markRead(id),
  };
  return { provider, deliver, elsewhere };
});

// Guards: the Graph adapter leaving a folder unread, or reading a binned one.
mailScopeContract(() => {
  const { provider, server, deliver } = createGraphHarness();
  server.addFolder("projects");
  const folders = { archive: "archive", own: "projects", trash: "deleteditems", junk: "junkemail" };
  return { provider, deliver, file: (id, place) => server.move(id, folders[place]) };
});

// Guards: Outlook's category undo moving mail.
mailLabelContract(() => {
  const { provider, server, deliver } = createGraphHarness();
  const stateOf = (id: string) => [server.folderOf(id), server.categoriesOf(id)];
  return { provider, deliver, stateOf };
});

// Guards: the Graph adapter giving two accounts the same stored message.
mailAccountsContract(async (accountId, mail) => {
  const { provider, deliver } = createGraphHarness({ accountId });
  // The server gives each mailbox ids of its own.
  deliver({ ...mail, id: `${accountId}-${mail.id}`, threadId: `${accountId}-${mail.threadId}` });
  const batch = await provider.sync(null, new AbortController().signal);
  return batch.ok ? batch.value.messages : [];
});

// Guards: a Graph attachment that cannot be listed or saved the way the documents use cases expect.
attachmentSourceContract(() => {
  const { provider, server } = createGraphHarness();
  const known = new Set<string>();
  return {
    account: ACCOUNT_1,
    source: {
      list: (_account, ids, signal) => provider.listAttachments(ids, signal),
      download: (_account, messageId, partId, signal) =>
        provider.downloadAttachment(messageId, partId, signal),
    },
    attach: (messageId, file) => {
      if (!known.has(messageId))
        server.add({ ...makeIncomingMessage(known.size + 1), id: messageId });
      known.add(messageId);
      server.attach(messageId, file);
    },
  };
});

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

// Guards: Outlook reading older than the date chosen, or miscounting it.
mailHistoryContract(() => {
  const { provider, deliver } = createGraphHarness({ pageSize: 2 });
  const token = JSON.stringify({ version: 2, links: {}, queue: [], next: null });
  return { provider, deliver, legacyCursor: { scope: "inbox", token } };
});
