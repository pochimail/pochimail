import {
  type AppliedCommand,
  type MailCommands,
  type MailProviderError,
  PartiallyApplied,
} from "@pochimail/actions/ports/mail-commands";
import type { AttachmentInfo } from "@pochimail/documents/model/attachment-info";
import type { AttachmentSourceError } from "@pochimail/documents/ports/attachment-source";
import type { AsyncResult, CancelSignal } from "@pochimail/kernel/common";
import type { MessageId } from "@pochimail/kernel/ids";
import { err, ok } from "@pochimail/kernel/result";
import type { DisplayFieldsReader } from "@pochimail/mailbox/ports/display-fields-reader";
import type { MailHistory } from "@pochimail/mailbox/ports/mail-history";
import type { MailReader } from "@pochimail/mailbox/ports/mail-reader";
import type { OneClickSender } from "@pochimail/net/egress/one-click-unsubscribe";
import { downloadAttachment, listAttachments } from "./attachments.ts";
import { applyCommands } from "./commands.ts";
import { countSince } from "./count.ts";
import { readDisplayFields, readMessageId } from "./display.ts";
import { flaggedPage } from "./flagged.ts";
import { UidHints } from "./hints.ts";
import { readingFrom, sinceOf } from "./history.ts";
import { Listings } from "./listings.ts";
import type { Identity } from "./mapping.ts";
import { syncFrom } from "./read-back.ts";
import { bySender, bySubject, searchPage } from "./search.ts";
import { type ImapAccount, withConnection } from "./session.ts";
import { type ImapSyncOptions, readByIds } from "./sync.ts";

export interface ImapProviderDeps extends Identity, ImapAccount {
  readonly sync?: ImapSyncOptions;
  /** Whether the user agreed to `Pochimail/` folders, for a server that takes no keywords. */
  readonly allowFolders?: () => Promise<boolean>;
  readonly unsubscribe?: OneClickSender;
}

export interface ImapProvider
  extends Required<MailReader<MailProviderError>>,
    MailHistory<MailProviderError>,
    Required<MailCommands>,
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
  // `\*` lets a client create keywords, which work like labels.
  const probed = await withConnection(deps, signal, async (connection) =>
    ok((await connection.mailboxOpen("INBOX")).permanentFlags?.has("\\*") === true),
  );
  if (!probed.ok) return probed;
  const trashed = new Map<MessageId, string>();
  const hints = new UidHints(deps.accountId);
  const listings = new Listings(deps.accountId);
  const labelled = new Map<MessageId, string>();
  return ok({
    sinceOf,
    readingFrom,
    countSince: (since, _page, signal) =>
      withConnection(deps, signal, (connection) => countSince(connection, since, deps)),
    sync: (cursor, signal) =>
      withConnection(deps, signal, (connection) =>
        syncFrom(connection, cursor, deps, deps.sync ?? {}, hints),
      ),
    searchSubjects: (terms, page, signal) =>
      withConnection(deps, signal, (connection) =>
        searchPage(connection, bySubject(terms), page, deps, deps.sync ?? {}),
      ),
    searchSender: (domain, page, signal) =>
      withConnection(deps, signal, (connection) =>
        searchPage(connection, bySender(domain), page, deps, deps.sync ?? {}),
      ),
    fetchMessages: (ids, signal) =>
      withConnection(deps, signal, (connection) =>
        readByIds(connection, ids, deps, deps.sync ?? {}, hints),
      ),
    messageLink: (id, signal) =>
      withConnection(deps, signal, async (connection) => {
        const read = await readMessageId(connection, id, hints);
        return read.ok ? ok({ messageId: read.value }) : read;
      }),
    flaggedIds: (page, signal) =>
      withConnection(deps, signal, (connection) =>
        flaggedPage(connection, page, deps, deps.sync ?? {}),
      ),
    mailboxState: (page, signal) =>
      withConnection(deps, signal, (connection) => listings.page(connection, page)),
    missingIds: (ids, signal) =>
      withConnection(deps, signal, (connection) => listings.missing(connection, ids)),
    fetchDisplayFields: (ids, signal) =>
      withConnection(deps, signal, (connection) => readDisplayFields(connection, ids, hints)),
    listAttachments: (ids, signal) =>
      withConnection(deps, signal, (connection) => listAttachments(connection, ids, hints)),
    downloadAttachment: (messageId, partId, signal) =>
      withConnection(deps, signal, (connection) =>
        downloadAttachment(connection, messageId, partId, hints),
      ),
    needsLabelFolders: async () => ok(!probed.value),
    applyCommands: async (commands, signal) => {
      const settings = {
        keywords: probed.value,
        allowFolders: (await deps.allowFolders?.()) ?? false,
        labelled,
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
