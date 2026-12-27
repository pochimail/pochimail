import type {
  MailCommands,
  MailProviderCapabilities,
  MailProviderError,
} from "@pochimail/actions/ports/mail-commands";
import type { AsyncResult, CancelSignal } from "@pochimail/kernel/common";
import { Cancelled, ProviderFailed } from "@pochimail/kernel/errors";
import { err, ok } from "@pochimail/kernel/result";
import type { MailReader } from "@pochimail/mailbox/ports/mail-reader";
import { readBody } from "./body.ts";
import type { Identity } from "./mapping.ts";
import { type ImapAccount, withConnection } from "./session.ts";
import { type ImapSyncOptions, syncPage } from "./sync.ts";

export interface ImapProviderDeps extends Identity, ImapAccount {
  readonly sync?: ImapSyncOptions;
}

export interface ImapProvider extends MailReader<MailProviderError>, MailCommands {}

/** Signs in once to read what the server can do. */
export async function createImapProvider(
  deps: ImapProviderDeps,
  signal: CancelSignal,
): AsyncResult<ImapProvider, MailProviderError> {
  const probed = await withConnection(deps, signal, async (connection) => {
    const inbox = await connection.mailboxOpen("INBOX");
    const capabilities: MailProviderCapabilities = {
      // `\*` lets a client create keywords, which work like labels.
      organization: inbox.permanentFlags?.has("\\*") ? "labels" : "folders",
      archive: "move-to-archive-folder",
      batchModify: null,
      deltaSync: true,
      pushWakeups: false,
      unsubscribeSend: false,
    };
    return ok(capabilities);
  });
  if (!probed.ok) return probed;
  return ok({
    capabilities: probed.value,
    sync: (cursor, signal) =>
      withConnection(deps, signal, (connection) =>
        syncPage(connection, cursor, deps, deps.sync ?? {}),
      ),
    fetchBody: (id, signal) =>
      withConnection(deps, signal, (connection) => readBody(connection, id)),
    applyCommands: async (_, signal) =>
      err(signal.aborted ? new Cancelled() : new ProviderFailed("IMAP cannot change mail yet")),
  });
}
