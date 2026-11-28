import type { OAuthTokenSource } from "@pochimail/accounts/ports/oauth";
import type { Command } from "@pochimail/actions/model/action";
import type {
  AppliedCommand,
  MailCommands,
  MailProviderCapabilities,
  MailProviderError,
} from "@pochimail/actions/ports/mail-commands";
import type { AttachmentInfo } from "@pochimail/documents/model/attachment-info";
import type { AttachmentSourceError } from "@pochimail/documents/ports/attachment-source";
import type { AsyncResult, CancelSignal } from "@pochimail/kernel/common";
import { Cancelled } from "@pochimail/kernel/errors";
import type { AccountId } from "@pochimail/kernel/ids";
import { err } from "@pochimail/kernel/result";
import type { MailReader, SyncCursor } from "@pochimail/mailbox/ports/mail-reader";
import type { RateLimitedClient } from "@pochimail/net/egress/rate-limit";
import { GmailAttachments } from "./attachments.ts";
import { GmailClient } from "./client.ts";
import { BATCH_MODIFY_MAX, GmailCommands } from "./commands.ts";
import { type DisplayFields, GmailDisplay } from "./display-fields.ts";
import type { Identity } from "./mapping.ts";
import { GmailSync, type GmailSyncOptions } from "./sync.ts";
import type { OneClickSender } from "./unsubscribe-headers.ts";

export const GMAIL_CAPABILITIES: MailProviderCapabilities = {
  organization: "labels",
  archive: "remove-inbox-label",
  batchModify: { maxCommands: BATCH_MODIFY_MAX },
  deltaSync: true,
  pushWakeups: false,
  unsubscribeSend: true,
};

export interface GmailProviderDeps extends Identity {
  readonly http: RateLimitedClient;
  readonly tokens: OAuthTokenSource;
  readonly sync?: GmailSyncOptions;
  /** The one-click unsubscribe path; without it unsubscribe is refused. */
  readonly unsubscribe?: OneClickSender;
}

export interface GmailProvider extends MailReader<MailProviderError>, MailCommands {
  /** Subject and snippet by id, for a screen; fetched live, never stored. Not part of any port yet. */
  fetchDisplayFields(
    ids: readonly string[],
    signal: CancelSignal,
  ): AsyncResult<readonly DisplayFields[], MailProviderError>;
  /** The attachments of these messages, read live and never stored (ADR 0014). */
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

/** The Gmail API behind the mailbox and actions ports (OAuth sign-in lives in net). */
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
    capabilities: GMAIL_CAPABILITIES,
    sync: (cursor: SyncCursor | null, signal) => live(signal, () => sync.execute(cursor, signal)),
    applyCommands: (
      list: readonly Command[],
      signal,
    ): AsyncResult<readonly AppliedCommand[], MailProviderError> =>
      live(signal, () => commands.execute(list, signal)),
    fetchBody: (messageId, signal) => live(signal, () => display.body(messageId, signal)),
    fetchDisplayFields: (ids, signal) => live(signal, () => display.fields(ids, signal)),
    listAttachments: (ids, signal) => live(signal, () => attachments.list(ids, signal)),
    downloadAttachment: (messageId, partId, signal) =>
      live(signal, () => attachments.download(messageId, partId, signal)),
  };
}
