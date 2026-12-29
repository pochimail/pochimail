import type { MailProviderError } from "@pochimail/actions/ports/mail-commands";
import type { AsyncResult, CancelSignal } from "@pochimail/kernel/common";
import { ProviderFailed } from "@pochimail/kernel/errors";
import { err, ok } from "@pochimail/kernel/result";
import type { IncomingMessage } from "@pochimail/mailbox/model/message";
import type { SubjectMatches, SyncBatch, SyncCursor } from "@pochimail/mailbox/ports/mail-reader";
import { z } from "zod";
import { deltaSchema, GRAPH_BASE, messageSchema, searchSchema } from "./api.ts";
import type { GraphClient } from "./client.ts";
import { decodeCursor, encodeCursor, type GraphPosition, linkSchema } from "./cursor.ts";
import { syncedFolders } from "./folders.ts";
import { type Identity, toIncoming } from "./mapping.ts";

// Graph can only return all headers or none; only the unsubscribe ones are read.
const MESSAGE_FIELDS =
  "id,conversationId,subject,receivedDateTime,isRead,hasAttachments,from,toRecipients,internetMessageHeaders";

export interface GraphSyncOptions {
  readonly pageSize?: number;
  readonly onSkipped?: (count: number) => void;
}

type Step = AsyncResult<SyncBatch, MailProviderError>;

const SEARCH_PAGE_SIZE = 40;
const searchPageSchema = z.object({
  term: z.number().int().nonnegative(),
  link: linkSchema.nullable(),
});

function parsedJson(text: string | null): unknown {
  try {
    return JSON.parse(text ?? "null");
  } catch {
    return null;
  }
}

const firstPage = (folder: string): string =>
  `${GRAPH_BASE}/mailFolders/${encodeURIComponent(folder)}/messages/delta?$select=id&$orderby=receivedDateTime+desc`;

export class GraphSync {
  private readonly pageSize: number;
  private readonly onSkipped: ((count: number) => void) | undefined;

  constructor(
    private readonly client: GraphClient,
    private readonly identity: Identity,
    options: GraphSyncOptions = {},
  ) {
    this.pageSize = options.pageSize ?? 100;
    this.onSkipped = options.onSkipped;
  }

  async execute(cursor: SyncCursor | null, signal: CancelSignal): Step {
    const stored = decodeCursor(cursor);
    if (stored !== null && stored.queue.length > 0) return this.page(stored, false, signal);
    return this.startRound(stored?.links ?? {}, false, signal);
  }

  /** One word per search: Graph stops a search at 1,000 results. */
  async search(
    terms: readonly string[],
    page: string | null,
    signal: CancelSignal,
  ): AsyncResult<SubjectMatches, MailProviderError> {
    const at = searchPageSchema.safeParse(parsedJson(page)).data ?? { term: 0, link: null };
    const term = terms[at.term];
    if (term === undefined) return ok({ messages: [], next: null });
    const reply = await this.client.get({
      url:
        at.link ??
        `${GRAPH_BASE}/messages?$search=${encodeURIComponent(`"subject:${term}"`)}&$select=id&$top=${SEARCH_PAGE_SIZE}`,
      signal,
    });
    if (!reply.ok) return reply;
    const parsed = searchSchema.safeParse(reply.value.json);
    if (!parsed.success) return err(new ProviderFailed("Unexpected Graph search"));
    const link = linkSchema.safeParse(parsed.data["@odata.nextLink"]).data ?? null;
    const messages = await this.messages(
      parsed.data.value.map((m) => m.id),
      signal,
    );
    if (!messages.ok) return messages;
    const next = link === null ? { term: at.term + 1, link } : { term: at.term, link };
    return ok({
      messages: messages.value,
      next: next.term < terms.length ? JSON.stringify(next) : null,
    });
  }

  private async startRound(
    links: GraphPosition["links"],
    restarted: boolean,
    signal: CancelSignal,
  ): Step {
    const folders = await syncedFolders(this.client, signal);
    if (!folders.ok) return folders;
    const kept = Object.fromEntries(
      folders.value.flatMap((id) => (links[id] === undefined ? [] : [[id, links[id]]])),
    );
    return this.page({ links: kept, queue: [...folders.value], next: null }, restarted, signal);
  }

  private async page(position: GraphPosition, restarted: boolean, signal: CancelSignal): Step {
    const [folder, ...rest] = position.queue;
    if (folder === undefined) return ok(batch([], position, restarted));
    const reply = await this.client.get({
      url: position.next ?? position.links[folder] ?? firstPage(folder),
      prefer: `odata.maxpagesize=${this.pageSize}`,
      signal,
    });
    if (!reply.ok) return reply;
    const { [folder]: _, ...others } = position.links;
    if (reply.value.status === 404)
      return this.page({ links: others, queue: rest, next: null }, restarted, signal);
    if (reply.value.status === 410) {
      if (restarted) return err(new ProviderFailed("Graph sync state keeps expiring"));
      return this.startRound({}, true, signal);
    }
    const parsed = deltaSchema.safeParse(reply.value.json);
    if (!parsed.success) return err(new ProviderFailed("Unexpected Graph delta"));
    const next = linkSchema.safeParse(parsed.data["@odata.nextLink"]).data;
    const delta = linkSchema.safeParse(parsed.data["@odata.deltaLink"]).data;
    if (next === undefined && delta === undefined)
      return err(new ProviderFailed("Graph delta has no link to continue from"));
    // A removal is a delete or a move; a move shows up again in the folder it went to.
    const changed = parsed.data.value.filter((m) => m["@removed"] === undefined).map((m) => m.id);
    const messages = await this.messages([...new Set(changed)], signal);
    if (!messages.ok) return messages;
    const after: GraphPosition =
      next === undefined
        ? { links: { ...others, [folder]: delta as string }, queue: rest, next: null }
        : { links: position.links, queue: position.queue, next };
    return ok(batch(messages.value, after, restarted));
  }

  private async messages(
    ids: readonly string[],
    signal: CancelSignal,
  ): AsyncResult<IncomingMessage[], MailProviderError> {
    const replies = await this.client.messages(ids, MESSAGE_FIELDS, signal);
    const out: IncomingMessage[] = [];
    let skipped = 0;
    for (const reply of replies) {
      if (!reply.ok) return reply;
      if (reply.value.status === 404) continue;
      const parsed = messageSchema.safeParse(reply.value.json);
      const message = parsed.success ? toIncoming(parsed.data, this.identity) : null;
      if (message === null) skipped += 1;
      else out.push(message);
    }
    if (skipped > 0) this.onSkipped?.(skipped);
    return ok(out);
  }
}

const batch = (
  messages: readonly IncomingMessage[],
  position: GraphPosition,
  restarted: boolean,
): SyncBatch => ({
  messages,
  nextCursor: encodeCursor(position),
  hasMore: position.queue.length > 0,
  restarted,
});
