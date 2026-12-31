import type { OAuthTokenSource } from "@pochimail/accounts/ports/oauth";
import type {
  MailCommands,
  MailProviderCapabilities,
  MailProviderError,
} from "@pochimail/actions/ports/mail-commands";
import type { AttachmentInfo } from "@pochimail/documents/model/attachment-info";
import type { AttachmentSourceError } from "@pochimail/documents/ports/attachment-source";
import type { AsyncResult, CancelSignal } from "@pochimail/kernel/common";
import { Cancelled } from "@pochimail/kernel/errors";
import { err } from "@pochimail/kernel/result";
import type { DisplayFieldsReader } from "@pochimail/mailbox/ports/display-fields-reader";
import type { MailReader, SyncCursor } from "@pochimail/mailbox/ports/mail-reader";
import type { OneClickSender } from "@pochimail/net/egress/one-click-unsubscribe";
import { type RateLimitedClient, type Sleep, systemSleep } from "@pochimail/net/egress/rate-limit";
import { GraphAttachments } from "./attachments.ts";
import { BATCH_MAX, GraphBatch } from "./batch.ts";
import { GraphClient } from "./client.ts";
import { GraphCommands } from "./commands.ts";
import { GraphDisplay } from "./display.ts";
import { mailboxState, missingIds } from "./listings.ts";
import type { Identity } from "./mapping.ts";
import { GraphSync, type GraphSyncOptions } from "./sync.ts";

const GRAPH_CAPABILITIES: MailProviderCapabilities = {
  organization: "folders",
  archive: "move-to-archive-folder",
  batchModify: { maxCommands: BATCH_MAX },
  deltaSync: true,
  pushWakeups: false,
  unsubscribeSend: true,
};

interface GraphProviderDeps extends Identity {
  readonly http: RateLimitedClient;
  readonly tokens: OAuthTokenSource;
  readonly sync?: GraphSyncOptions;
  readonly unsubscribe?: OneClickSender;
  /** Waits out a throttled request of a batch. */
  readonly sleep?: Sleep;
}

export interface GraphProvider
  extends Required<MailReader<MailProviderError>>,
    MailCommands,
    DisplayFieldsReader<MailProviderError> {
  /** The signed-in mailbox's address: Microsoft's id token does not carry it for these scopes. */
  fetchAddress(signal: CancelSignal): AsyncResult<string, MailProviderError>;
  fetchWebLink(messageId: string, signal: CancelSignal): AsyncResult<string, MailProviderError>;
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

export function createGraphProvider(deps: GraphProviderDeps): GraphProvider {
  const client = new GraphClient({
    http: deps.http,
    tokens: deps.tokens,
    accountId: deps.accountId,
  });
  const attachments = new GraphAttachments(client);
  const sync = new GraphSync(client, attachments, deps, deps.sync);
  const display = new GraphDisplay(client);
  const batch = new GraphBatch(client, deps.sleep ?? systemSleep);
  const commands = new GraphCommands(client, batch, deps.unsubscribe);
  const live = <T>(signal: CancelSignal, run: () => AsyncResult<T, MailProviderError>) =>
    signal.aborted ? Promise.resolve(err(new Cancelled())) : run();
  return {
    capabilities: GRAPH_CAPABILITIES,
    sync: (cursor: SyncCursor | null, signal) => live(signal, () => sync.execute(cursor, signal)),
    applyCommands: (list, signal) => live(signal, () => commands.execute(list, signal)),
    searchSubjects: (terms, page, signal) => live(signal, () => sync.search(terms, page, signal)),
    flaggedIds: (page, signal) => live(signal, () => sync.flagged(page, signal)),
    mailboxState: (page, signal) => live(signal, () => mailboxState(client, page, signal)),
    missingIds: (ids, signal) => live(signal, () => missingIds(client, ids, signal)),
    fetchBody: (messageId, signal) => live(signal, () => display.body(messageId, signal)),
    fetchDisplayFields: (ids, signal) => live(signal, () => display.fields(ids, signal)),
    fetchAddress: (signal) => live(signal, () => display.address(signal)),
    fetchWebLink: (messageId, signal) => live(signal, () => display.webLink(messageId, signal)),
    listAttachments: (ids, signal) => live(signal, () => attachments.list(ids, signal)),
    downloadAttachment: (messageId, partId, signal) =>
      live(signal, () => attachments.download(messageId, partId, signal)),
  };
}
