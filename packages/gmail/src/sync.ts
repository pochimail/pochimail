import type { MailProviderError } from "@pochimail/actions/ports/mail-commands";
import type { AsyncResult, CancelSignal } from "@pochimail/kernel/common";
import { ProviderFailed } from "@pochimail/kernel/errors";
import { err, ok, type Result } from "@pochimail/kernel/result";
import { messageIdSchema } from "@pochimail/kernel/schemas";
import type { IncomingMessage } from "@pochimail/mailbox/model/message";
import { isWithin } from "@pochimail/mailbox/policies/read-depth";
import {
  RefusedForGood,
  readFailed,
  ServerFailed,
  serverFailureHolds,
} from "@pochimail/mailbox/policies/unreadable-mail";
import type { ReadSince } from "@pochimail/mailbox/ports/mail-history";
import type { MailMatches, SyncBatch, SyncCursor } from "@pochimail/mailbox/ports/mail-reader";
import {
  attachmentMessageSchema,
  EXTRA_QUOTA_UNITS,
  GMAIL_QUOTA_UNITS,
  type GmailAttachmentPart,
  type GmailMetadata,
  historySchema,
  metadataSchema,
  profileSchema,
} from "./api.ts";
import { nest } from "./attachments.ts";
import type { GmailClient } from "./client.ts";
import { dateQuery, decodeCursor, encodeCursor, type GmailPosition } from "./cursor.ts";
import { listMessages } from "./listings.ts";
import { type Identity, needsParts, SYNC_HEADERS, toIncoming } from "./mapping.ts";

const SYNC_BATCH_QUOTA_UNITS = 1_000;
// Small: a search page runs beside the syncs and shares their quota.
const SEARCH_PAGE_SIZE = 40;
const METADATA_FIELDS =
  "id,threadId,labelIds,sizeEstimate,internalDate,payload/mimeType,payload/filename,payload/headers,payload/parts/filename";
const TREE_FIELDS = `id,payload(mimeType,${nest(3)})`;

export interface GmailSyncOptions {
  readonly pageSize?: number;
  readonly concurrency?: number;
  readonly onSkipped?: (count: number) => void;
}

type Step = AsyncResult<SyncBatch, MailProviderError>;
type Reply = Result<IncomingMessage | "gone" | null, MailProviderError>;

export class GmailSync {
  private readonly pageSize: number;
  private readonly concurrency: number;
  private readonly onSkipped: ((count: number) => void) | undefined;

  constructor(
    private readonly client: GmailClient,
    private readonly identity: Identity,
    options: GmailSyncOptions = {},
  ) {
    this.pageSize =
      options.pageSize ??
      Math.floor(
        (SYNC_BATCH_QUOTA_UNITS - GMAIL_QUOTA_UNITS.messagesList) / GMAIL_QUOTA_UNITS.messagesGet,
      );
    this.concurrency = options.concurrency ?? 10;
    this.onSkipped = options.onSkipped;
  }

  execute(cursor: SyncCursor | null, signal: CancelSignal): Step {
    const position = decodeCursor(cursor);
    if (position === null) return this.startBackfill(null, false, signal);
    if (position.kind === "history") return this.historyPage(position, signal);
    if (position.startHistoryId === "") return this.startBackfill(position.since, false, signal);
    return this.backfillPage(position, false, signal);
  }

  search(terms: readonly string[], page: string | null, signal: CancelSignal) {
    return this.matching(`{${terms.map((term) => `subject:"${term}"`).join(" ")}}`, page, signal);
  }

  searchSender(domain: string, page: string | null, signal: CancelSignal) {
    return this.matching(`from:${domain}`, page, signal);
  }

  private async matching(
    q: string,
    page: string | null,
    signal: CancelSignal,
  ): AsyncResult<MailMatches, MailProviderError> {
    const listed = await listMessages(this.client, signal, {
      q,
      ...(page === null ? {} : { pageToken: page }),
      maxResults: SEARCH_PAGE_SIZE,
    });
    if (!listed.ok) return listed;
    const messages = await this.metadata(
      listed.value.messages.map((m) => m.id),
      signal,
      page !== null,
    );
    if (!messages.ok) return messages;
    return ok({ messages: messages.value, next: listed.value.nextPageToken ?? null });
  }

  private async startBackfill(since: ReadSince, restarted: boolean, signal: CancelSignal): Step {
    const profile = await this.client.call({
      path: "profile",
      cost: EXTRA_QUOTA_UNITS.profile,
      signal,
    });
    if (!profile.ok) return profile;
    const parsed = profileSchema.safeParse(profile.value.json);
    if (!parsed.success) return err(new ProviderFailed("Unexpected Gmail profile"));
    return this.backfillPage(
      {
        kind: "backfill",
        startHistoryId: parsed.data.historyId,
        pageToken: "",
        since,
        after: since,
        before: null,
      },
      restarted,
      signal,
    );
  }

  private async backfillPage(
    position: Extract<GmailPosition, { kind: "backfill" }>,
    restarted: boolean,
    signal: CancelSignal,
  ): Step {
    const listed = await listMessages(this.client, signal, {
      maxResults: this.pageSize,
      ...dateQuery(position.after, position.before),
      ...(position.pageToken === "" ? {} : { pageToken: position.pageToken }),
    });
    if (!listed.ok) return listed;
    const messages = await this.metadata(
      listed.value.messages.map((m) => m.id),
      signal,
      position.pageToken !== "",
    );
    if (!messages.ok) return messages;
    const next = afterPage(position, listed.value.nextPageToken);
    return ok({
      messages: messages.value,
      nextCursor: encodeCursor(next),
      // After older mail, history follows at once, for what arrived meanwhile.
      hasMore: next.kind === "backfill" || position.before !== null,
      restarted,
    });
  }

  private async historyPage(
    position: Extract<GmailPosition, { kind: "history" }>,
    signal: CancelSignal,
  ): Step {
    const listed = await this.client.call({
      path: "history",
      query: {
        startHistoryId: position.historyId,
        historyTypes: ["messageAdded", "messageDeleted", "labelAdded", "labelRemoved"],
        ...(position.pageToken === "" ? {} : { pageToken: position.pageToken }),
      },
      cost: GMAIL_QUOTA_UNITS.historyList,
      signal,
    });
    if (!listed.ok) return listed;
    if (listed.value.status === 404) return this.startBackfill(position.since, true, signal);
    const parsed = historySchema.safeParse(listed.value.json);
    if (!parsed.success) return err(new ProviderFailed("Unexpected Gmail history"));
    const deleted = new Set(
      parsed.data.history.flatMap((h) => h.messagesDeleted.map((c) => c.message.id)),
    );
    const changed = new Set(
      parsed.data.history.flatMap((h) =>
        [...h.messagesAdded, ...h.labelsAdded, ...h.labelsRemoved].map((c) => c.message.id),
      ),
    );
    const messages = await this.metadata(
      [...changed].filter((id) => !deleted.has(id)),
      signal,
      true,
    );
    if (!messages.ok) return messages;
    const next = parsed.data.nextPageToken;
    return ok({
      messages: messages.value.filter((m) => isWithin(m.receivedAt, position.since)),
      removed: [...deleted].map((id) => messageIdSchema.parse(id)),
      nextCursor: encodeCursor({
        kind: "history",
        historyId: next === undefined ? parsed.data.historyId : position.historyId,
        pageToken: next ?? "",
        since: position.since,
      }),
      hasMore: next !== undefined,
      restarted: false,
    });
  }

  private read(
    id: string,
    query: Record<string, string | readonly string[]>,
    signal: CancelSignal,
  ) {
    return this.client.call({
      path: `messages/${encodeURIComponent(id)}`,
      query,
      cost:
        query.format === "full" ? GMAIL_QUOTA_UNITS.messagesGetFull : GMAIL_QUOTA_UNITS.messagesGet,
      signal,
    });
  }

  private async message(
    id: string,
    signal: CancelSignal,
  ): AsyncResult<IncomingMessage | "gone" | null, MailProviderError> {
    const reply = await this.read(
      id,
      { format: "metadata", metadataHeaders: SYNC_HEADERS, fields: METADATA_FIELDS },
      signal,
    );
    if (!reply.ok) return reply;
    if (reply.value.status === 404) return ok("gone");
    const parsed = metadataSchema.safeParse(reply.value.json);
    if (!parsed.success) return ok(null);
    const tree = await this.tree(parsed.data, signal);
    if (!tree.ok) return tree;
    return ok(toIncoming(parsed.data, this.identity, tree.value));
  }

  private async tree(
    message: GmailMetadata,
    signal: CancelSignal,
  ): AsyncResult<GmailAttachmentPart | undefined, MailProviderError> {
    if (!needsParts(message)) return ok(undefined);
    const reply = await this.read(message.id, { format: "full", fields: TREE_FIELDS }, signal);
    if (!reply.ok) return reply;
    return ok(attachmentMessageSchema.safeParse(reply.value.json).data?.payload);
  }

  /** Past the first page of a walk, a page refused whole is left out, or it would never move on. */
  async metadata(
    ids: readonly string[],
    signal: CancelSignal,
    pastFirstPage = false,
  ): AsyncResult<IncomingMessage[], MailProviderError> {
    const replies: Reply[] = [];
    for (let i = 0; i < ids.length; i += this.concurrency) {
      const chunk = ids.slice(i, i + this.concurrency);
      const messages = await Promise.all(chunk.map((id) => this.message(id, signal)));
      const stopped = messages.find(
        (m) => !m.ok && !(m.error instanceof RefusedForGood || m.error instanceof ServerFailed),
      );
      if (stopped?.ok === false) return stopped;
      replies.push(...messages);
    }
    return this.keep(replies, pastFirstPage);
  }

  private keep(
    replies: readonly Reply[],
    pastFirstPage: boolean,
  ): Result<IncomingMessage[], MailProviderError> {
    const out = replies.flatMap((r) =>
      r.ok && r.value !== null && r.value !== "gone" ? [r.value] : [],
    );
    const refused = replies.flatMap((r) => (r.ok ? [] : [r.error]));
    const failing = refused.filter((error) => error instanceof ServerFailed);
    const [failure] = failing;
    if (failure && serverFailureHolds(replies.length - refused.length, failing.length))
      return err(failure);
    const [first] = refused;
    if (first !== undefined && !pastFirstPage && readFailed(out.length, refused.length))
      return err(first);
    const skipped = refused.length + replies.filter((r) => r.ok && r.value === null).length;
    if (skipped > 0) this.onSkipped?.(skipped);
    return ok(out);
  }
}

/** The next page of the walk in hand, then the walk of what is older, then history. */
function afterPage(
  position: Extract<GmailPosition, { kind: "backfill" }>,
  pageToken: string | undefined,
): GmailPosition {
  if (pageToken !== undefined) return { ...position, pageToken };
  const { startHistoryId, since, after } = position;
  if (after !== since) return { ...position, pageToken: "", after: since, before: after };
  return { kind: "history", historyId: startHistoryId, pageToken: "", since };
}
