import type { MailProviderError } from "@pochimail/actions/ports/mail-commands";
import { ProviderFailed } from "@pochimail/kernel/errors";
import type { MessageId } from "@pochimail/kernel/ids";
import { err, ok, type Result } from "@pochimail/kernel/result";
import type { IncomingMessage } from "@pochimail/mailbox/model/message";
import type { SubjectMatches, SyncBatch, SyncCursor } from "@pochimail/mailbox/ports/mail-reader";
import type { ImapConnection } from "@pochimail/net/egress/imap-connection";
import { decodeCursor, encodeCursor, type ImapFolderPosition, type ImapMark } from "./cursor.ts";
import { readFolders } from "./folders.ts";
import type { UidHints } from "./hints.ts";
import { type Identity, SYNC_HEADERS, toIncoming } from "./mapping.ts";

export interface ImapSyncOptions {
  readonly pageSize?: number;
  readonly onSkipped?: (count: number) => void;
}

const DEFAULT_PAGE_SIZE = 500;
const SEARCH_PAGE_SIZE = 200;
// Some servers limit the length of a command or how deep an OR nests.
const TERMS_PER_SEARCH = 10;

/** The UIDs that appeared or changed since `since`, or every UID on a first walk. */
async function changedUids(
  connection: ImapConnection,
  since: ImapMark | undefined,
  head: ImapMark,
): Promise<number[] | false> {
  const search = async (query: Parameters<ImapConnection["search"]>[0]) =>
    (await connection.search(query, { uid: true })) || false;
  if (since === undefined) return search({ all: true });
  if (since.modseq !== "0" && head.modseq !== "0")
    return search({ modseq: BigInt(since.modseq) + 1n });
  const found = await search({ uid: `${since.uidNext}:*` });
  // `n:*` always matches the last message, even below n.
  return found === false ? false : found.filter((uid) => uid >= since.uidNext);
}

async function read(
  connection: ImapConnection,
  uids: number[],
  identity: Identity,
  options: ImapSyncOptions,
  seen?: (id: MessageId, uid: number) => void,
): Promise<IncomingMessage[]> {
  if (uids.length === 0) return [];
  const fetched = await connection.fetchAll(
    uids,
    {
      uid: true,
      flags: true,
      internalDate: true,
      size: true,
      envelope: true,
      bodyStructure: true,
      headers: SYNC_HEADERS,
    },
    { uid: true },
  );
  const messages: IncomingMessage[] = [];
  for (const raw of fetched.sort((a, b) => b.uid - a.uid)) {
    const message = toIncoming(raw, identity);
    if (!message) continue;
    messages.push(message);
    seen?.(message.id, raw.uid);
  }
  if (messages.length < fetched.length) options.onSkipped?.(fetched.length - messages.length);
  return messages;
}

async function matchingUids(
  connection: ImapConnection,
  terms: readonly string[],
): Promise<number[] | false> {
  const found = new Set<number>();
  for (let start = 0; start < terms.length; start += TERMS_PER_SEARCH) {
    const chunk = terms.slice(start, start + TERMS_PER_SEARCH);
    const uids = await connection.search(
      { or: chunk.map((subject) => ({ subject })) },
      { uid: true },
    );
    if (!uids) return false;
    for (const uid of uids) found.add(uid);
  }
  return [...found];
}

/** One page of the INBOX mail whose subject holds a word, newest first; `below` is the last UID read. */
export async function searchPage(
  connection: ImapConnection,
  terms: readonly string[],
  below: string | null,
  identity: Identity,
  options: ImapSyncOptions,
): Promise<Result<SubjectMatches, MailProviderError>> {
  const inbox = await connection.mailboxOpen("INBOX", { readOnly: true });
  if (inbox.exists === 0) return ok({ messages: [], next: null });
  return readBelow(connection, await matchingUids(connection, terms), below, identity, options);
}

/** The newest of the UIDs a search found that are still below `below`. */
export async function readBelow(
  connection: ImapConnection,
  found: number[] | false | undefined,
  below: string | null,
  identity: Identity,
  options: ImapSyncOptions,
): Promise<Result<SubjectMatches, MailProviderError>> {
  if (!found) return err(new ProviderFailed("The mail server refused the search"));
  const limit = below === null ? Number.POSITIVE_INFINITY : Number(below);
  const left = found.filter((uid) => uid < limit).sort((a, b) => a - b);
  const page = left.slice(-SEARCH_PAGE_SIZE);
  return ok({
    messages: await read(connection, page, identity, options),
    next: page.length < left.length ? String(page[0]) : null,
  });
}

interface FolderPage {
  readonly messages: IncomingMessage[];
  readonly position: ImapFolderPosition;
  readonly hasMore: boolean;
  readonly restarted: boolean;
}

/** One page of the walk through a folder, newest first. */
async function folderPage(
  connection: ImapConnection,
  path: string,
  stored: ImapFolderPosition | undefined,
  identity: Identity,
  options: ImapSyncOptions,
  hints: UidHints,
): Promise<Result<FolderPage, MailProviderError>> {
  const folder = await connection.mailboxOpen(path, { readOnly: true });
  const uidValidity = String(folder.uidValidity);
  const restarted = stored !== undefined && stored.uidValidity !== uidValidity;
  const position = restarted ? undefined : stored;
  const since = position?.since;
  const head = position?.walk?.head ?? {
    uidNext: folder.uidNext,
    modseq: String(folder.noModseq ? 0 : (folder.highestModseq ?? 0)),
  };

  const found = folder.exists === 0 ? [] : await changedUids(connection, since, head);
  if (!found) return err(new ProviderFailed("The mail server refused the search"));
  const below = position?.walk?.below ?? Number.POSITIVE_INFINITY;
  const left = found.filter((uid) => uid < below).sort((a, b) => a - b);
  const page = left.slice(-(options.pageSize ?? DEFAULT_PAGE_SIZE));
  const hasMore = page.length < left.length;

  return ok({
    messages: await read(connection, page, identity, options, (id, uid) =>
      hints.remember(path, id, uid),
    ),
    position: hasMore
      ? { uidValidity, since, walk: { head, below: page[0] as number } }
      : { uidValidity, since: head },
    hasMore,
    restarted,
  });
}

/** One page of INBOX; once it is read through, one page of the Sent folder comes with it. */
export async function syncPage(
  connection: ImapConnection,
  cursor: SyncCursor | null,
  identity: Identity,
  options: ImapSyncOptions,
  hints: UidHints,
): Promise<Result<SyncBatch, MailProviderError>> {
  const stored = decodeCursor(cursor) ?? undefined;
  const inbox = await folderPage(connection, "INBOX", stored, identity, options, hints);
  if (!inbox.ok) return inbox;
  const path = inbox.value.hasMore ? undefined : (await readFolders(connection)).sent;
  const sent =
    path === undefined
      ? undefined
      : await folderPage(connection, path, stored?.sent, identity, options, hints);
  if (sent && !sent.ok) return sent;

  return ok({
    messages: [...inbox.value.messages, ...(sent?.value.messages ?? [])],
    nextCursor: encodeCursor({
      ...inbox.value.position,
      sent: sent?.value.position ?? stored?.sent,
    }),
    hasMore: inbox.value.hasMore || (sent?.value.hasMore ?? false),
    restarted: inbox.value.restarted || (sent?.value.restarted ?? false),
  });
}
