import { createInMemorySecretStore } from "@pochimail/accounts/testing/in-memory-secret-store";
import { AiUnavailable } from "@pochimail/classification/errors";
import type { EmailType } from "@pochimail/classification/model/email-type";
import { createGroundTruthClassifier } from "@pochimail/classification/testing/ground-truth-classifier";
import { attachmentSourceContract } from "@pochimail/documents/testing/attachment-source-contract";
import { idIn } from "@pochimail/imap/mapping";
import { AuthExpired, type ProviderError, RateLimited } from "@pochimail/kernel/errors";
import type { MessageId } from "@pochimail/kernel/ids";
import { err, ok } from "@pochimail/kernel/result";
import { mailHistoryContract } from "@pochimail/mailbox/testing/mail-history-contract";
import { createFakeClock } from "../fake-clock.ts";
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
import { asDelivered, connectImap, createImapHarness } from "./imap-harness.ts";

async function makeProvider(options: Parameters<typeof createImapHarness>[0] = {}) {
  const { server, deps } = await createImapHarness({
    ...options,
    pageSize: 2,
    unsubscribe: async () => ok(undefined),
  });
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

// Guards: the IMAP adapter drifting from the provider contract.
mailProviderContract(() => makeProvider());

// Guards: IMAP mail changed elsewhere staying as it was, on servers with and without CONDSTORE.
for (const condstore of [true, false])
  mailChangesContract(async () => {
    const folders = { Archive: "\\Archive", Trash: "\\Trash" };
    const harness = await makeProvider({ condstore, folders });
    const { server } = harness;
    const elsewhere = {
      archive: (id: string) => server.file(id, "Archive"),
      trash: (id: string) => server.file(id, "Trash"),
      delete: (id: string) => server.remove(id),
      read: (id: string) => server.markSeen(id),
    };
    return { ...harness, elsewhere };
  });

// Guards: IMAP's undo losing where mail was.
mailUndoContract(async () => {
  const harness = await makeProvider();
  const placeOf = (id: MessageId) =>
    ["INBOX", "Archive", "Trash"]
      .filter((path) => harness.server.folder(path)?.some((held) => held.id === id))
      .join();
  return { ...harness, placeOf };
});

// Guards: IMAP listing a company's mail or naming one email differently from the others.
mailSenderContract(makeProvider);

// Guards: an account whose mail has no size, so it shows no space figure.
mailSizeContract(makeProvider);

// Guards: the IMAP adapter leaving a folder unread, or reading a binned one.
mailScopeContract(async () => {
  const folders = { Archive: "\\Archive", Projects: undefined, Trash: "\\Trash", Junk: "\\Junk" };
  const harness = await makeProvider({ folders });
  const names = { archive: "Archive", own: "Projects", trash: "Trash", junk: "Junk" };
  return { ...harness, file: (id, place) => harness.server.file(id, names[place]) };
});

// Guards: IMAP's label undo losing where mail was, with keywords and with folders.
for (const keywords of [true, false])
  mailLabelContract(async () => {
    const folders = { Archive: "\\Archive", Trash: "\\Trash" };
    const harness = await makeProvider({ folders, keywords, allowFolders: true });
    const stateOf = (id: string) =>
      ["INBOX", "Archive", "Pochimail/Travel"].flatMap((path) =>
        (harness.server.folder(path) ?? [])
          .filter((held) => held.id === id)
          .map((held) => [path, held.flags.includes("Travel")]),
      );
    return { ...harness, stateOf };
  });

// Guards: the IMAP adapter giving two accounts the same stored message.
mailAccountsContract(async (accountId, mail) => {
  const { server, deps } = await createImapHarness({ accountId });
  server.add(mail);
  const batch = await (await connectImap(deps)).sync(null, new AbortController().signal);
  return batch.ok ? batch.value.messages : [];
});

// Guards: an IMAP attachment that cannot be listed or saved the way the documents use cases expect.
attachmentSourceContract(async () => {
  const { server, deps } = await createImapHarness();
  const provider = await connectImap(deps);
  const known = new Map<string, string>();
  const onServer = (id: string) => idIn(ACCOUNT_1, `<${id}>`);
  return {
    account: ACCOUNT_1,
    source: {
      list: async (_account, ids, signal) => {
        const listed = await provider.listAttachments(ids.map(onServer), signal);
        if (!listed.ok) return listed;
        return ok(
          listed.value.map((file) => ({ ...file, messageId: known.get(file.messageId) ?? "" })),
        );
      },
      download: (_account, messageId, partId, signal) =>
        provider.downloadAttachment(onServer(messageId), partId, signal),
    },
    attach: (messageId, file) => {
      if (!known.has(onServer(messageId)))
        server.add({ ...makeIncomingMessage(known.size + 1), id: messageId as MessageId });
      known.set(onServer(messageId), messageId);
      server.attach(messageId, file);
    },
  };
});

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
    failNextSync: (error) => {
      if (error instanceof RateLimited || error instanceof AuthExpired) failure = error;
      else server.failNext("EXAMINE", "drop");
    },
    snapshot: store.snapshot,
    committedOutbox: store.committedOutbox,
  };
});

// Guards: IMAP reading older than the date chosen, or miscounting it.
mailHistoryContract(async () => {
  const harness = await makeProvider();
  const token = JSON.stringify({ uidValidity: "1", queue: [] });
  return { ...harness, legacyCursor: { scope: "inbox", token } };
});
