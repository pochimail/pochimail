import type { OAuthTokenSource } from "@pochimail/accounts/ports/oauth";
import type { Command } from "@pochimail/actions/model/action";
import type {
  AppliedCommand,
  MailCommands,
  MailProviderError,
} from "@pochimail/actions/ports/mail-commands";
import type { AttachmentInfo } from "@pochimail/documents/model/attachment-info";
import type { AttachmentSourceError } from "@pochimail/documents/ports/attachment-source";
import type { AsyncResult, CancelSignal } from "@pochimail/kernel/common";
import { Cancelled } from "@pochimail/kernel/errors";
import type { AccountId } from "@pochimail/kernel/ids";
import { err, ok } from "@pochimail/kernel/result";
import type { MailHistory } from "@pochimail/mailbox/ports/mail-history";
import type { MailReader, SyncCursor } from "@pochimail/mailbox/ports/mail-reader";
import type { OneClickSender } from "@pochimail/net/egress/one-click-unsubscribe";
import type { RateLimitedClient } from "@pochimail/net/egress/rate-limit";
import { GmailAttachments } from "./attachments.ts";
import { GmailClient } from "./client.ts";
import { GmailCommands } from "./commands.ts";
import { countSince } from "./count.ts";
import { readingFrom, sinceOf } from "./cursor.ts";
import { type DisplayFields, GmailDisplay } from "./display-fields.ts";
import { flaggedIds, mailboxState, missingIds } from "./listings.ts";
import type { Identity } from "./mapping.ts";
import { GmailSync, type GmailSyncOptions } from "./sync.ts";

const STATE_CONCURRENCY = 10;

const webUrl = (address: string, id: string): string =>
  `https://mail.google.com/mail/?authuser=${encodeURIComponent(address)}#all/${encodeURIComponent(id)}`;

interface GmailProviderDeps extends Identity {
  readonly http: RateLimitedClient;
  readonly tokens: OAuthTokenSource;
  /** Gmail's web pages name the account by its address. */
  readonly address: string;
  readonly sync?: GmailSyncOptions;
  readonly unsubscribe?: OneClickSender;
}

export interface GmailProvider
  extends Required<MailReader<MailProviderError>>,
    MailHistory<MailProviderError>,
    MailCommands {
  fetchDisplayFields(
    ids: readonly string[],
    signal: CancelSignal,
  ): AsyncResult<readonly DisplayFields[], MailProviderError>;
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

export function createGmailProvider(deps: GmailProviderDeps): GmailProvider {
  const account: { id: AccountId } = { id: deps.accountId };
  const client = new GmailClient({ http: deps.http, tokens: deps.tokens, account });
  const sync = new GmailSync(client, deps, deps.sync);
  const commands = new GmailCommands(client, deps.unsubscribe);
  const display = new GmailDisplay(client);
  const attachments = new GmailAttachments(client);
  const live = <T>(signal: CancelSignal, run: () => AsyncResult<T, MailProviderError>) =>
    signal.aborted ? Promise.resolve(err(new Cancelled())) : run();
  return {
    sinceOf,
    readingFrom,
    countSince: (since, page, signal) =>
      live(signal, () => countSince(client, deps.http.perMinute, since, page, signal)),
    sync: (cursor: SyncCursor | null, signal) => live(signal, () => sync.execute(cursor, signal)),
    applyCommands: (
      list: readonly Command[],
      signal,
    ): AsyncResult<readonly AppliedCommand[], MailProviderError> =>
      live(signal, () => commands.execute(list, signal)),
    searchSubjects: (terms, page, signal) => live(signal, () => sync.search(terms, page, signal)),
    flaggedIds: (page, signal) => live(signal, () => flaggedIds(client, page, signal)),
    fetchMessages: (ids, signal) => live(signal, () => sync.metadata(ids, signal)),
    searchSender: (domain, page, signal) =>
      live(signal, () => sync.searchSender(domain, page, signal)),
    messageLink: (id, signal) => live(signal, async () => ok({ webUrl: webUrl(deps.address, id) })),
    mailboxState: (page, signal) => live(signal, () => mailboxState(client, page, signal)),
    missingIds: (ids, signal) =>
      live(signal, () => missingIds(client, ids, STATE_CONCURRENCY, signal)),
    fetchDisplayFields: (ids, signal) => live(signal, () => display.fields(ids, signal)),
    listAttachments: (ids, signal) => live(signal, () => attachments.list(ids, signal)),
    downloadAttachment: (messageId, partId, signal) =>
      live(signal, () => attachments.download(messageId, partId, signal)),
  };
}
