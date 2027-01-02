import { createInMemorySecretStore } from "@pochimail/accounts/testing/in-memory-secret-store";
import { AiUnavailable } from "@pochimail/classification/errors";
import type { EmailType } from "@pochimail/classification/model/email-type";
import { createGroundTruthClassifier } from "@pochimail/classification/testing/ground-truth-classifier";
import { AuthExpired, type ProviderError, RateLimited } from "@pochimail/kernel/errors";
import type { MessageId, ThreadId } from "@pochimail/kernel/ids";
import type { IncomingMessage } from "@pochimail/mailbox/model/message";
import { mailHistoryContract } from "@pochimail/mailbox/testing/mail-history-contract";
import { createInMemoryUnitOfWork } from "../in-memory-store.ts";
import {
  mailAccountsContract,
  mailChangesContract,
  mailLabelContract,
  mailProviderContract,
  mailScopeContract,
  mailSenderContract,
  mailSizeContract,
} from "../mail-provider-contract.ts";
import { runSyncContract } from "../sync-contract.ts";
import { createGmailHarness, withOwners } from "./gmail-harness.ts";

// Guards: the Gmail adapter drifting from the provider and sync contracts every adapter must meet.
mailProviderContract(() => {
  const { provider, deliver } = createGmailHarness({ pageSize: 2 });
  return { provider, deliver };
});

// Guards: an account whose mail has no size, so it shows no space figure.
// Guards: a company's mail listed short, or a row that opens nothing.
mailSenderContract(() => {
  const { provider, deliver } = createGmailHarness({ pageSize: 2 });
  return { provider, deliver };
});

mailSizeContract(() => {
  const { provider, deliver } = createGmailHarness();
  return { provider, deliver };
});

// Guards: Gmail mail changed elsewhere staying as it was.
mailChangesContract(() => {
  const { provider, server, deliver } = createGmailHarness({});
  const elsewhere = {
    archive: (id: MessageId) => server.relabel(id, [], ["INBOX"]),
    trash: (id: MessageId) => server.relabel(id, ["TRASH"], ["INBOX"]),
    delete: (id: MessageId) => server.purge(id),
    read: (id: MessageId) => server.markRead(id),
  };
  return { provider, deliver, elsewhere };
});

// Guards: the Gmail adapter leaving filed mail unread, or reading binned mail.
mailScopeContract(() => {
  const { provider, server, deliver } = createGmailHarness({});
  const labels = { archive: [], own: ["Label_1"], trash: ["TRASH"], junk: ["SPAM"] };
  return { provider, deliver, file: (id, place) => server.relabel(id, labels[place], ["INBOX"]) };
});

// Guards: Gmail's label undo moving mail.
mailLabelContract(() => {
  const { provider, server, deliver } = createGmailHarness({});
  return { provider, deliver, stateOf: (id) => server.labelsOf(id).toSorted() };
});

// Guards: the Gmail adapter giving two accounts the same stored message.
mailAccountsContract(async (accountId, mail) => {
  const { provider, deliver } = createGmailHarness({}, accountId);
  // The server gives each mailbox ids of its own.
  deliver({
    ...mail,
    id: `${accountId}-${mail.id}` as MessageId,
    threadId: `${accountId}-${mail.threadId}` as ThreadId,
  });
  const batch = await provider.sync(null, new AbortController().signal);
  return batch.ok ? batch.value.messages : [];
});

runSyncContract(() => {
  const { provider, server, clock, deliver } = createGmailHarness({ pageSize: 2 });
  const owners = new Map<string, Pick<IncomingMessage, "workspaceId" | "accountId">>();
  const store = createInMemoryUnitOfWork();
  const labels = new Map<string, EmailType>();
  const classifier = createGroundTruthClassifier(labels);
  let next = 0;
  return {
    uow: store.uow,
    secrets: createInMemorySecretStore(),
    provider: withOwners(provider, owners),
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

// Guards: Gmail reading older than the date chosen, or miscounting it.
mailHistoryContract(() => {
  const { provider, deliver } = createGmailHarness({ pageSize: 2 });
  return { provider, deliver, legacyCursor: { scope: "inbox", token: "b|1000|" } };
});
