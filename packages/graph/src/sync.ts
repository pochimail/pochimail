import type { MailProviderError } from "@pochimail/actions/ports/mail-commands";
import type { AsyncResult, CancelSignal } from "@pochimail/kernel/common";
import { ProviderFailed } from "@pochimail/kernel/errors";
import type { MessageId } from "@pochimail/kernel/ids";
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
import type { FlaggedIds, SyncBatch, SyncCursor } from "@pochimail/mailbox/ports/mail-reader";
import {
  deltaSchema,
  deltaUrl,
  flagPageSchema,
  GRAPH_BASE,
  type GraphMessage,
  messageSchema,
} from "./api.ts";
import type { GraphAttachments } from "./attachments.ts";
import { BadRequest, type GraphClient } from "./client.ts";
import { decodeCursor, encodeCursor, type GraphPosition, linkSchema } from "./cursor.ts";
import { type Folders, mailFolders } from "./folders.ts";
import { goneIds } from "./listings.ts";
import { type Identity, toIncoming } from "./mapping.ts";
import { createMessageReader } from "./message-reader.ts";
import { readBack } from "./read-back.ts";
import { searchPage } from "./search.ts";

export interface GraphSyncOptions {
  readonly pageSize?: number;
  readonly onSkipped?: (count: number) => void;
}

/** Messages a delta page holds. */
export const DEFAULT_PAGE_SIZE = 100;

type Step = AsyncResult<SyncBatch, MailProviderError>;

// Only the user's own flag: `importance` is set by the sender.
const FLAGGED_URL = `${GRAPH_BASE}/messages?$filter=${encodeURIComponent("flag/flagStatus eq 'flagged'")}&$select=id,flag&$top=100`;
// Graph does not document that filter: a mailbox that refuses it is listed whole instead.
const EVERY_FLAG_URL = `${GRAPH_BASE}/messages?$select=id,flag&$top=100`;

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
    this.pageSize = options.pageSize ?? DEFAULT_PAGE_SIZE;
    this.read = createMessageReader(client);
    this.onSkipped = options.onSkipped;
  }

  async execute(cursor: SyncCursor | null, signal: CancelSignal): Step {
    const stored = decodeCursor(cursor);
    if (stored?.back !== undefined) {
      const messages = (ids: readonly string[]) => this.messages(ids, signal, true);
      const deps = { client: this.client, pageSize: this.pageSize, messages };
      return readBack(deps, stored, stored.back, signal);
    }
    if (stored !== null && stored.queue.length > 0) return this.page(stored, false, signal);
    // A position from before sizes were read starts over: what left meanwhile is read again too.
    const from = { links: stored?.links ?? {}, since: stored?.since ?? null };
    return this.startRound(from, cursor !== null && stored === null, signal);
  }

  search(terms: readonly string[], page: string | null, signal: CancelSignal) {
    const clauses = terms.map((term) => `subject:${term}`);
    const read = (ids: readonly string[]) => this.messages(ids, signal, page !== null);
    return searchPage(this.client, read, clauses, page, signal);
  }

  searchSender(domain: string, page: string | null, signal: CancelSignal) {
    const read = (ids: readonly string[]) => this.messages(ids, signal, page !== null);
    return searchPage(this.client, read, [`from:${domain}`], page, signal);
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
    from: Pick<GraphPosition, "links" | "since">,
    restarted: boolean,
    signal: CancelSignal,
  ): Step {
    const { links, since } = from;
    this.known = null;
    const folders = await this.folders(signal);
    if (!folders.ok) return folders;
    const { synced } = folders.value;
    const kept = Object.fromEntries(
      synced.flatMap((id) => (links[id] === undefined ? [] : [[id, links[id]]])),
    );
    const first = await this.page(
      { links: kept, queue: [...synced], next: null, since },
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
      url: position.next ?? position.links[folder] ?? deltaUrl(folder),
      prefer: `odata.maxpagesize=${this.pageSize}`,
      signal,
    });
    if (!reply.ok) return reply;
    if (reply.value.status === 404) return this.dropFolder(position, restarted, signal);
    if (reply.value.status === 410) {
      if (restarted) return err(new ProviderFailed("Graph sync state keeps expiring"));
      return this.startRound({ links: {}, since: position.since }, true, signal);
    }
    const parsed = deltaSchema.safeParse(reply.value.json);
    if (!parsed.success) return err(new ProviderFailed("Unexpected Graph delta"));
    const next = linkSchema.safeParse(parsed.data["@odata.nextLink"]).data;
    const delta = linkSchema.safeParse(parsed.data["@odata.deltaLink"]).data;
    const { [folder]: _, ...others } = position.links;
    if (next === undefined && delta === undefined)
      return err(new ProviderFailed("Graph delta has no link to continue from"));
    const wanted = (received: string | undefined) =>
      received === undefined || isWithin(received, position.since);
    const changed = parsed.data.value
      .filter((m) => m["@removed"] === undefined && wanted(m.receivedDateTime))
      .map((m) => m.id);
    const pastFirstPage = position.next !== null || Object.keys(position.links).length > 0;
    const messages = await this.messages([...new Set(changed)], signal, pastFirstPage);
    if (!messages.ok) return messages;
    // A removal is a delete or a move. A move to a synced folder shows up there; the others do not.
    const left = parsed.data.value.filter((m) => m["@removed"] !== undefined).map((m) => m.id);
    const gone = await this.gone([...new Set(left)], signal);
    if (!gone.ok) return gone;
    const after: GraphPosition =
      next === undefined
        ? { ...position, links: { ...others, [folder]: delta as string }, queue: rest, next: null }
        : { ...position, next };
    const kept = messages.value.filter((m) => wanted(m.receivedAt));
    return ok({ ...batch(kept, after, restarted), removed: gone.value });
  }

  private async dropFolder(
    position: GraphPosition,
    restarted: boolean,
    signal: CancelSignal,
  ): Step {
    const [folder = "", ...rest] = position.queue;
    const { [folder]: link, ...others } = position.links;
    const without = { ...position, links: others, queue: rest, next: null };
    const after = await this.page(without, restarted, signal);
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

  /** Past the first page of a walk, a page refused whole is left out, or it would never move on. */
  async messages(
    ids: readonly string[],
    signal: CancelSignal,
    pastFirstPage = false,
  ): AsyncResult<IncomingMessage[], MailProviderError> {
    const answered = readable(await this.read(ids, signal), pastFirstPage);
    if (!answered.ok) return answered;
    const { read } = answered.value;
    let { skipped } = answered.value;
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

function readable(
  replies: Awaited<ReturnType<ReturnType<typeof createMessageReader>>>,
  pastFirstPage: boolean,
): Result<{ read: GraphMessage[]; skipped: number }, MailProviderError> {
  const stopped = replies.find(
    (r) => !r.ok && !(r.error instanceof RefusedForGood || r.error instanceof ServerFailed),
  );
  if (stopped?.ok === false) return stopped;
  const read: GraphMessage[] = [];
  const refused: MailProviderError[] = [];
  let skipped = 0;
  for (const reply of replies) {
    if (!reply.ok) refused.push(reply.error);
    else if (reply.value.status !== 404) {
      const parsed = messageSchema.safeParse(reply.value.json);
      if (parsed.success) read.push(parsed.data);
      else skipped += 1;
    }
  }
  const failing = refused.filter((error) => error instanceof ServerFailed);
  const [failure] = failing;
  if (failure && serverFailureHolds(replies.length - refused.length, failing.length))
    return err(failure);
  const [first] = refused;
  if (first !== undefined && !pastFirstPage && readFailed(read.length, refused.length))
    return err(first);
  return ok({ read, skipped: skipped + refused.length });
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
