import {
  type AppliedCommand,
  type MailCommands,
  type MailProviderCapabilities,
  type MailProviderError,
  PartiallyApplied,
} from "@pochimail/actions/ports/mail-commands";
import type { AttachmentInfo } from "@pochimail/documents/model/attachment-info";
import type { AttachmentSourceError } from "@pochimail/documents/ports/attachment-source";
import type { AsyncResult, CancelSignal } from "@pochimail/kernel/common";
import type { MessageId } from "@pochimail/kernel/ids";
import { err, ok } from "@pochimail/kernel/result";
import type { DisplayFieldsReader } from "@pochimail/mailbox/ports/display-fields-reader";
import type { MailPush, MailReader } from "@pochimail/mailbox/ports/mail-reader";
import type { OneClickSender } from "@pochimail/net/egress/one-click-unsubscribe";
import { downloadAttachment, listAttachments } from "./attachments.ts";
import { readBody } from "./body.ts";
import { applyCommands } from "./commands.ts";
import { readDisplayFields } from "./display.ts";
import { flaggedPage } from "./flagged.ts";
import { UidHints } from "./hints.ts";
import { idleInbox } from "./idle.ts";
import type { Identity } from "./mapping.ts";
import { type ImapAccount, withConnection } from "./session.ts";
import { type ImapSyncOptions, searchPage, syncPage } from "./sync.ts";

export interface ImapProviderDeps extends Identity, ImapAccount {
  readonly sync?: ImapSyncOptions;
  /** The user agreed to `Pochimail/` folders, for a server that takes no keywords. */
  readonly allowFolders?: boolean;
  readonly unsubscribe?: OneClickSender;
}

export interface ImapProvider
  extends MailReader<MailProviderError>,
    MailPush<MailProviderError>,
    MailCommands,
    DisplayFieldsReader<MailProviderError> {
  listAttachments(
    messageIds: readonly string[],
    signal: CancelSignal,
  ): AsyncResult<readonly AttachmentInfo[], AttachmentSourceError>;
  downloadAttachment(
    messageId: string,
    partId: string,
    signal: CancelSignal,
  ): AsyncResult<Uint8Array, AttachmentSourceError>;
}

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
      pushWakeups: connection.capabilities.has("IDLE"),
      unsubscribeSend: deps.unsubscribe !== undefined,
    };
    return ok(capabilities);
  });
  if (!probed.ok) return probed;
  const trashed = new Map<MessageId, string>();
  const hints = new UidHints(deps.accountId);
  return ok({
    capabilities: probed.value,
    sync: (cursor, signal) =>
      withConnection(deps, signal, (connection) =>
        syncPage(connection, cursor, deps, deps.sync ?? {}, hints),
      ),
    searchSubjects: (terms, page, signal) =>
      withConnection(deps, signal, (connection) =>
        searchPage(connection, terms, page, deps, deps.sync ?? {}),
      ),
    flaggedIds: (page, signal) =>
      withConnection(deps, signal, (connection) =>
        flaggedPage(connection, page, deps, deps.sync ?? {}),
      ),
    fetchBody: (id, signal) =>
      withConnection(deps, signal, (connection) => readBody(connection, id, hints)),
    fetchDisplayFields: (ids, signal) =>
      withConnection(deps, signal, (connection) => readDisplayFields(connection, ids, hints)),
    watch: (onChange, signal) => idleInbox(deps, onChange, signal),
    listAttachments: (ids, signal) =>
      withConnection(deps, signal, (connection) => listAttachments(connection, ids, hints)),
    downloadAttachment: (messageId, partId, signal) =>
      withConnection(deps, signal, (connection) =>
        downloadAttachment(connection, messageId, partId, hints),
      ),
    applyCommands: async (commands, signal) => {
      const settings = {
        keywords: probed.value.organization === "labels",
        allowFolders: deps.allowFolders ?? false,
        unsubscribe: deps.unsubscribe,
        trashed,
        hints,
      };
      const applied: AppliedCommand[] = [];
      const done = await withConnection(deps, signal, (connection) =>
        applyCommands(connection, commands, settings, signal, applied),
      );
      if (done.ok) return ok(applied);
      return err(applied.length > 0 ? new PartiallyApplied(done.error, applied) : done.error);
    },
  });
}
