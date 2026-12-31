import type { MailProviderError } from "@pochimail/actions/ports/mail-commands";
import type { AsyncResult, CancelSignal } from "@pochimail/kernel/common";
import { ProviderFailed } from "@pochimail/kernel/errors";
import type { MessageId } from "@pochimail/kernel/ids";
import { err, ok } from "@pochimail/kernel/result";
import { messageIdSchema } from "@pochimail/kernel/schemas";
import type { IncomingMessage } from "@pochimail/mailbox/model/message";
import type {
  FlaggedIds,
  SubjectMatches,
  SyncBatch,
  SyncCursor,
} from "@pochimail/mailbox/ports/mail-reader";
import { z } from "zod";
import {
  deltaSchema,
  flagPageSchema,
  GRAPH_BASE,
  type GraphMessage,
  idPageSchema,
  messageSchema,
} from "./api.ts";
import type { GraphAttachments } from "./attachments.ts";
import { BadRequest, type GraphClient } from "./client.ts";
import { decodeCursor, encodeCursor, type GraphPosition, linkSchema } from "./cursor.ts";
import { type Folders, mailFolders } from "./folders.ts";
import { goneIds } from "./listings.ts";
import { type Identity, toIncoming } from "./mapping.ts";
import { createMessageReader } from "./message-reader.ts";

export interface GraphSyncOptions {
  readonly pageSize?: number;
  readonly onSkipped?: (count: number) => void;
}

type Step = AsyncResult<SyncBatch, MailProviderError>;

const SEARCH_PAGE_SIZE = 40;
// Graph returns no more than this for one search, newest first.
const SEARCH_CAP = 1000;
const searchPageSchema = z.object({
  term: z.number().int().nonnegative(),
  link: linkSchema.nullable(),
  before: z.iso.date().nullable().default(null),
  found: z.number().int().nonnegative().default(0),
});
type SearchPosition = z.infer<typeof searchPageSchema>;

const nextTerm = ({ term }: Pick<SearchPosition, "term">): SearchPosition => ({
  term: term + 1,
  link: null,
  before: null,
  found: 0,
});

/** On through the results; past the cap, the same word again from the oldest day reached. */
function nextSearch(
  at: SearchPosition,
  link: string | null,
  returned: number,
  messages: readonly IncomingMessage[],
): SearchPosition {
  const found = at.found + returned;
  if (link !== null) return { ...at, link, found };
  const oldest = messages
    .map((m) => m.receivedAt)
    .sort()[0]
    ?.slice(0, 10);
  if (found < SEARCH_CAP || oldest === undefined || oldest === at.before) return nextTerm(at);
  return { term: at.term, link: null, before: oldest, found: 0 };
}

// Only the user's own flag: `importance` is set by the sender.
const FLAGGED_URL = `${GRAPH_BASE}/messages?$filter=${encodeURIComponent("flag/flagStatus eq 'flagged'")}&$select=id,flag&$top=100`;
// Graph does not document that filter: a mailbox that refuses it is listed whole instead.
const EVERY_FLAG_URL = `${GRAPH_BASE}/messages?$select=id,flag&$top=100`;

function searchUrl(term: string, before: string | null): string {
  const query = before === null ? `subject:${term}` : `subject:${term} AND received<=${before}`;
  return `${GRAPH_BASE}/messages?$search=${encodeURIComponent(`"${query}"`)}&$select=id&$top=${SEARCH_PAGE_SIZE}`;
}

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
  private readonly read: ReturnType<typeof createMessageReader>;
  private readonly onSkipped: ((count: number) => void) | undefined;
  /** Read at the start of each round, and on first need after a restart. */
  private known: Folders | null = null;

  constructor(
    private readonly client: GraphClient,
    private readonly attachments: GraphAttachments,
    private readonly identity: Identity,
    options: GraphSyncOptions = {},
  ) {
    this.pageSize = options.pageSize ?? 100;
    this.read = createMessageReader(client);
    this.onSkipped = options.onSkipped;
  }

  async execute(cursor: SyncCursor | null, signal: CancelSignal): Step {
    const stored = decodeCursor(cursor);
    if (stored !== null && stored.queue.length > 0) return this.page(stored, false, signal);
    // A position from before sizes were read starts over: what left meanwhile is read again too.
    return this.startRound(stored?.links ?? {}, cursor !== null && stored === null, signal);
  }

  /** One word per search, so each word gets the whole result cap. */
  async search(
    terms: readonly string[],
    page: string | null,
    signal: CancelSignal,
  ): AsyncResult<SubjectMatches, MailProviderError> {
    const at = searchPageSchema.safeParse(parsedJson(page)).data ?? nextTerm({ term: -1 });
    const term = terms[at.term];
    if (term === undefined) return ok({ messages: [], next: null });
    const matches = (messages: IncomingMessage[], next: SearchPosition): SubjectMatches => ({
      messages,
      next: next.term < terms.length ? JSON.stringify(next) : null,
    });
    const reply = await this.client.get({ url: at.link ?? searchUrl(term, at.before), signal });
    if (!reply.ok) {
      // A server that refuses the dated query must not stop the words after this one.
      if (at.before !== null && reply.error instanceof BadRequest)
        return ok(matches([], nextTerm(at)));
      return reply;
    }
    const parsed = idPageSchema.safeParse(reply.value.json);
    if (!parsed.success) return err(new ProviderFailed("Unexpected Graph search"));
    const link = linkSchema.safeParse(parsed.data["@odata.nextLink"]).data ?? null;
    const messages = await this.messages(
      parsed.data.value.map((m) => m.id),
      signal,
    );
    if (!messages.ok) return messages;
    const next = nextSearch(at, link, parsed.data.value.length, messages.value);
    return ok(matches(messages.value, next));
  }

  async flagged(
    page: string | null,
    signal: CancelSignal,
  ): AsyncResult<FlaggedIds, MailProviderError> {
    const url = linkSchema.safeParse(page).data ?? FLAGGED_URL;
    const reply = await this.client.get({ url, signal });
    if (!reply.ok) {
      if (url === FLAGGED_URL && reply.error instanceof BadRequest)
        return this.flagged(EVERY_FLAG_URL, signal);
      return reply;
    }
    const parsed = flagPageSchema.safeParse(reply.value.json);
    if (!parsed.success) return err(new ProviderFailed("Unexpected Graph flagged list"));
    return ok({
      ids: parsed.data.value
        .filter((m) => m.flag?.flagStatus === "flagged")
        .map((m) => messageIdSchema.parse(m.id)),
      next: linkSchema.safeParse(parsed.data["@odata.nextLink"]).data ?? null,
    });
  }

  private async startRound(
    links: GraphPosition["links"],
    restarted: boolean,
    signal: CancelSignal,
  ): Step {
    this.known = null;
    const folders = await this.folders(signal);
    if (!folders.ok) return folders;
    const { synced } = folders.value;
    const kept = Object.fromEntries(
      synced.flatMap((id) => (links[id] === undefined ? [] : [[id, links[id]]])),
    );
    const first = await this.page(
      { links: kept, queue: [...synced], next: null },
      restarted,
      signal,
    );
    // A folder that is gone took its mail where no delta looks: the places must be read again.
    const lost = Object.keys(links).some((id) => !synced.includes(id));
    return first.ok && lost ? ok({ ...first.value, restarted: true }) : first;
  }

  private async folders(signal: CancelSignal): AsyncResult<Folders, MailProviderError> {
    if (this.known !== null) return ok(this.known);
    const read = await mailFolders(this.client, signal);
    if (read.ok) this.known = read.value;
    return read;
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
    if (reply.value.status === 404) return this.dropFolder(position, restarted, signal);
    if (reply.value.status === 410) {
      if (restarted) return err(new ProviderFailed("Graph sync state keeps expiring"));
      return this.startRound({}, true, signal);
    }
    const parsed = deltaSchema.safeParse(reply.value.json);
    if (!parsed.success) return err(new ProviderFailed("Unexpected Graph delta"));
    const next = linkSchema.safeParse(parsed.data["@odata.nextLink"]).data;
    const delta = linkSchema.safeParse(parsed.data["@odata.deltaLink"]).data;
    const { [folder]: _, ...others } = position.links;
    if (next === undefined && delta === undefined)
      return err(new ProviderFailed("Graph delta has no link to continue from"));
    const changed = parsed.data.value.filter((m) => m["@removed"] === undefined).map((m) => m.id);
    const messages = await this.messages([...new Set(changed)], signal);
    if (!messages.ok) return messages;
    // A removal is a delete or a move. A move to a synced folder shows up there; the others do not.
    const left = parsed.data.value.filter((m) => m["@removed"] !== undefined).map((m) => m.id);
    const gone = await this.gone([...new Set(left)], signal);
    if (!gone.ok) return gone;
    const after: GraphPosition =
      next === undefined
        ? { links: { ...others, [folder]: delta as string }, queue: rest, next: null }
        : { links: position.links, queue: position.queue, next };
    return ok({ ...batch(messages.value, after, restarted), removed: gone.value });
  }

  private async dropFolder(
    position: GraphPosition,
    restarted: boolean,
    signal: CancelSignal,
  ): Step {
    const [folder = "", ...rest] = position.queue;
    const { [folder]: link, ...others } = position.links;
    const after = await this.page({ links: others, queue: rest, next: null }, restarted, signal);
    // Its mail may now be binned. A never-read folder is skipped, or a stuck one restarts every round.
    const read = link !== undefined || position.next !== null;
    return after.ok && read ? ok({ ...after.value, restarted: true }) : after;
  }

  private async gone(
    ids: readonly string[],
    signal: CancelSignal,
  ): AsyncResult<readonly MessageId[], MailProviderError> {
    if (ids.length === 0) return ok([]);
    const folders = await this.folders(signal);
    return folders.ok ? goneIds(this.client, ids, folders.value, signal) : folders;
  }

  private async messages(
    ids: readonly string[],
    signal: CancelSignal,
  ): AsyncResult<IncomingMessage[], MailProviderError> {
    const replies = await this.read(ids, signal);
    const read: GraphMessage[] = [];
    let skipped = 0;
    for (const reply of replies) {
      if (!reply.ok) return reply;
      if (reply.value.status === 404) continue;
      const parsed = messageSchema.safeParse(reply.value.json);
      if (parsed.success) read.push(parsed.data);
      else skipped += 1;
    }
    const counts = await this.attachments.countFiles(
      read.filter((m) => m.hasAttachments).map((m) => m.id),
      signal,
    );
    if (!counts.ok) return counts;
    const folders = await this.folders(signal);
    if (!folders.ok) return folders;
    const out: IncomingMessage[] = [];
    for (const item of read) {
      const message = toIncoming(item, this.identity, counts.value.get(item.id), folders.value);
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
