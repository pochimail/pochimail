import type { MailProviderError } from "@pochimail/actions/ports/mail-commands";
import type { AsyncResult, CancelSignal } from "@pochimail/kernel/common";
import { ProviderFailed } from "@pochimail/kernel/errors";
import { err, ok } from "@pochimail/kernel/result";
import { messageIdSchema } from "@pochimail/kernel/schemas";
import type { IncomingMessage } from "@pochimail/mailbox/model/message";
import type {
  FlaggedIds,
  SubjectMatches,
  SyncBatch,
  SyncCursor,
} from "@pochimail/mailbox/ports/mail-reader";
import { GMAIL_QUOTA_UNITS } from "@pochimail/net/egress/rate-limit";
import {
  attachmentMessageSchema,
  EXTRA_QUOTA_UNITS,
  type GmailAttachmentPart,
  type GmailMetadata,
  historySchema,
  messageListSchema,
  metadataSchema,
  profileSchema,
} from "./api.ts";
import { nest } from "./attachments.ts";
import type { GmailClient } from "./client.ts";
import { decodeCursor, encodeCursor, type GmailPosition } from "./cursor.ts";
import { FLAGGED_LABELS, type Identity, needsParts, SYNC_HEADERS, toIncoming } from "./mapping.ts";

const SYNC_BATCH_QUOTA_UNITS = 1_000;
// Small: a search page runs beside the syncs and shares their quota.
const SEARCH_PAGE_SIZE = 40;
const FLAGGED_PAGE_SIZE = 500;
const METADATA_FIELDS =
  "id,threadId,labelIds,sizeEstimate,internalDate,payload/mimeType,payload/filename,payload/headers,payload/parts/filename";
const TREE_FIELDS = `id,payload(mimeType,${nest(3)})`;

export interface GmailSyncOptions {
  readonly pageSize?: number;
  readonly concurrency?: number;
  readonly onSkipped?: (count: number) => void;
}

type Step = AsyncResult<SyncBatch, MailProviderError>;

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
    if (position === null) return this.startBackfill(false, signal);
    if (position.kind === "backfill") return this.backfillPage(position, false, signal);
    return this.historyPage(position, signal);
  }

  async search(
    terms: readonly string[],
    page: string | null,
    signal: CancelSignal,
  ): AsyncResult<SubjectMatches, MailProviderError> {
    const listed = await this.list(signal, {
      q: `{${terms.map((term) => `subject:"${term}"`).join(" ")}}`,
      ...(page === null ? {} : { pageToken: page }),
      maxResults: SEARCH_PAGE_SIZE,
    });
    if (!listed.ok) return listed;
    const messages = await this.metadata(
      listed.value.messages.map((m) => m.id),
      signal,
    );
    if (!messages.ok) return messages;
    return ok({ messages: messages.value, next: listed.value.nextPageToken ?? null });
  }

  /** One label per listing, because Gmail matches several `labelIds` together, not either. */
  async flagged(
    page: string | null,
    signal: CancelSignal,
  ): AsyncResult<FlaggedIds, MailProviderError> {
    const [label = FLAGGED_LABELS[0], token = ""] = page?.split(":") ?? [];
    const listed = await this.list(signal, {
      labelIds: label,
      maxResults: FLAGGED_PAGE_SIZE,
      ...(token === "" ? {} : { pageToken: token }),
    });
    if (!listed.ok) return listed;
    const { nextPageToken } = listed.value;
    const nextLabel = FLAGGED_LABELS[FLAGGED_LABELS.findIndex((l) => l === label) + 1];
    const after = nextLabel === undefined ? null : `${nextLabel}:`;
    return ok({
      ids: listed.value.messages.map((m) => messageIdSchema.parse(m.id)),
      next: nextPageToken === undefined ? after : `${label}:${nextPageToken}`,
    });
  }

  private async list(signal: CancelSignal, query: Record<string, string | number>) {
    const listed = await this.client.call({
      path: "messages",
      query,
      cost: GMAIL_QUOTA_UNITS.messagesList,
      signal,
    });
    if (!listed.ok) return listed;
    const parsed = messageListSchema.safeParse(listed.value.json);
    return parsed.success
      ? ok(parsed.data)
      : err(new ProviderFailed("Unexpected Gmail message list"));
  }

  private async startBackfill(restarted: boolean, signal: CancelSignal): Step {
    const profile = await this.client.call({
      path: "profile",
      cost: EXTRA_QUOTA_UNITS.profile,
      signal,
    });
    if (!profile.ok) return profile;
    const parsed = profileSchema.safeParse(profile.value.json);
    if (!parsed.success) return err(new ProviderFailed("Unexpected Gmail profile"));
    return this.backfillPage(
      { kind: "backfill", startHistoryId: parsed.data.historyId, pageToken: "" },
      restarted,
      signal,
    );
  }

  private async backfillPage(
    position: Extract<GmailPosition, { kind: "backfill" }>,
    restarted: boolean,
    signal: CancelSignal,
  ): Step {
    const listed = await this.list(signal, {
      maxResults: this.pageSize,
      ...(position.pageToken === "" ? {} : { pageToken: position.pageToken }),
    });
    if (!listed.ok) return listed;
    const messages = await this.metadata(
      listed.value.messages.map((m) => m.id),
      signal,
    );
    if (!messages.ok) return messages;
    const next = listed.value.nextPageToken;
    return ok({
      messages: messages.value,
      nextCursor: encodeCursor(
        next === undefined
          ? { kind: "history", historyId: position.startHistoryId, pageToken: "" }
          : { ...position, pageToken: next },
      ),
      hasMore: next !== undefined,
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
        historyTypes: ["messageAdded", "labelAdded", "labelRemoved"],
        ...(position.pageToken === "" ? {} : { pageToken: position.pageToken }),
      },
      cost: GMAIL_QUOTA_UNITS.historyList,
      signal,
    });
    if (!listed.ok) return listed;
    if (listed.value.status === 404) return this.startBackfill(true, signal);
    const parsed = historySchema.safeParse(listed.value.json);
    if (!parsed.success) return err(new ProviderFailed("Unexpected Gmail history"));
    const added = [
      ...new Set(
        parsed.data.history.flatMap((h) =>
          [...h.messagesAdded, ...h.labelsAdded, ...h.labelsRemoved].map((c) => c.message.id),
        ),
      ),
    ];
    const messages = await this.metadata(added, signal);
    if (!messages.ok) return messages;
    const next = parsed.data.nextPageToken;
    return ok({
      messages: messages.value,
      nextCursor: encodeCursor({
        kind: "history",
        historyId: next === undefined ? parsed.data.historyId : position.historyId,
        pageToken: next ?? "",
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
      cost: GMAIL_QUOTA_UNITS.messagesGet,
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

  private async metadata(
    ids: readonly string[],
    signal: CancelSignal,
  ): AsyncResult<IncomingMessage[], MailProviderError> {
    const out: IncomingMessage[] = [];
    let skipped = 0;
    for (let i = 0; i < ids.length; i += this.concurrency) {
      const chunk = ids.slice(i, i + this.concurrency);
      const messages = await Promise.all(chunk.map((id) => this.message(id, signal)));
      for (const message of messages) {
        if (!message.ok) return message;
        if (message.value === "gone") continue;
        if (message.value === null) skipped += 1;
        else out.push(message.value);
      }
    }
    if (skipped > 0) this.onSkipped?.(skipped);
    return ok(out);
  }
}
