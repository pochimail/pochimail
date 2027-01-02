import type { MailProviderError } from "@pochimail/actions/ports/mail-commands";
import { ProviderFailed } from "@pochimail/kernel/errors";
import type { MessageId } from "@pochimail/kernel/ids";
import { err, ok, type Result } from "@pochimail/kernel/result";
import type { IncomingMessage } from "@pochimail/mailbox/model/message";
import { isWithin } from "@pochimail/mailbox/policies/read-depth";
import { readFailed, serverFailureHolds } from "@pochimail/mailbox/policies/unreadable-mail";
import type { ReadSince } from "@pochimail/mailbox/ports/mail-history";
import type { SyncBatch, SyncCursor } from "@pochimail/mailbox/ports/mail-reader";
import type { ImapConnection } from "@pochimail/net/egress/imap-connection";
import { changed, countsOf, folderStatuses, mailLeft } from "./counts.ts";
import {
  decodeCursor,
  encodeCursor,
  fromRanges,
  type ImapFolderPosition,
  type ImapMark,
  type ImapPosition,
  toRanges,
} from "./cursor.ts";
import { byUid, type Folders, locate, readFolders, storedFolders } from "./folders.ts";
import type { UidHints } from "./hints.ts";
import { type Identity, imapId, SYNC_HEADERS, toIncoming } from "./mapping.ts";
import { fetchReadable } from "./readable.ts";

export interface ImapSyncOptions {
  readonly pageSize?: number;
  readonly onSkipped?: (count: number) => void;
}

/** Past the first page of a walk, a page refused whole is left out, or it would never move on. */
type PageOptions = ImapSyncOptions & { readonly pastFirstPage?: boolean };

export const DEFAULT_PAGE_SIZE = 500;

const DAY_MS = 86_400_000;

/**
 * What to search for the mail between two dates. IMAP compares days in the server's own zone, so a
 * day is added on each side and what was read is filtered.
 */
export const searchDates = (since: ReadSince, before: ReadSince = null) => ({
  ...(since === null ? {} : { since: new Date(Date.parse(since) - DAY_MS) }),
  ...(before === null ? {} : { before: new Date(Date.parse(before) + DAY_MS) }),
});

/** The UIDs that appeared or changed since `since`, or every UID on a first walk. */
async function changedUids(
  connection: ImapConnection,
  since: ImapMark | undefined,
  head: ImapMark,
  readSince: ReadSince,
): Promise<number[] | false> {
  const search = async (query: Parameters<ImapConnection["search"]>[0]) =>
    (await connection.search({ ...query, ...searchDates(readSince) }, { uid: true })) || false;
  if (since === undefined) return search({ all: true });
  if (since.modseq !== "0" && head.modseq !== "0")
    return search({ modseq: BigInt(since.modseq) + 1n });
  // A position written before read marks were kept: everything is read once more.
  if (since.unseen === undefined && head.unseen !== undefined) return search({ all: true });
  const found = await search({ uid: `${since.uidNext}:*` });
  if (found === false) return false;
  // `n:*` always matches the last message, even below n.
  const added = found.filter((uid) => uid >= since.uidNext);
  return [...added, ...readChanged(since, head).filter((uid) => uid < since.uidNext)];
}

/** The UIDs read or marked unread between two positions. */
function readChanged(since: ImapMark, head: ImapMark): number[] {
  const before = fromRanges(since.unseen ?? "");
  const now = fromRanges(head.unseen ?? "");
  return [
    ...[...before].filter((uid) => !now.has(uid)),
    ...[...now].filter((uid) => !before.has(uid)),
  ];
}

/** Where a walk starting now will have got to. */
async function markOf(
  connection: ImapConnection,
  folder: Awaited<ReturnType<ImapConnection["mailboxOpen"]>>,
): Promise<ImapMark | false> {
  const modseq = String(folder.noModseq ? 0 : (folder.highestModseq ?? 0));
  const mark = { uidNext: folder.uidNext, modseq };
  if (modseq !== "0") return mark;
  const unseen = folder.exists === 0 ? [] : await connection.search({ seen: false }, { uid: true });
  return unseen ? { ...mark, unseen: toRanges(unseen) } : false;
}

export async function read(
  connection: ImapConnection,
  uids: number[],
  identity: Identity,
  options: PageOptions,
  seen?: (id: MessageId, uid: number) => void,
): Promise<IncomingMessage[]> {
  if (uids.length === 0) return [];
  const { fetched, refused, failing } = await fetchReadable(connection, uids, {
    uid: true,
    flags: true,
    internalDate: true,
    size: true,
    envelope: true,
    bodyStructure: true,
    headers: SYNC_HEADERS,
  });
  if (serverFailureHolds(fetched.length, failing.length)) throw failing[0];
  const left = [...refused, ...failing];
  if (!options.pastFirstPage && readFailed(fetched.length, left.length)) throw left[0];
  const messages: IncomingMessage[] = [];
  for (const raw of fetched.sort((a, b) => b.uid - a.uid)) {
    const message = toIncoming(raw, identity);
    if (!message) continue;
    messages.push(message);
    seen?.(message.id, raw.uid);
  }
  const skipped = fetched.length - messages.length + left.length;
  if (skipped > 0) options.onSkipped?.(skipped);
  return messages;
}

/** The named messages, read from wherever each one now sits. */
export async function readByIds(
  connection: ImapConnection,
  ids: readonly MessageId[],
  identity: Identity,
  options: ImapSyncOptions,
  hints: UidHints,
): Promise<Result<readonly IncomingMessage[], MailProviderError>> {
  const messages: IncomingMessage[] = [];
  const folders = await storedFolders(connection);
  for await (const found of locate(connection, folders, ids, hints, true))
    messages.push(...(await read(connection, [...byUid(found).keys()], identity, options)));
  return ok(messages);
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
  readSince: ReadSince,
): Promise<Result<FolderPage, MailProviderError>> {
  const folder = await connection.mailboxOpen(path, { readOnly: true });
  const uidValidity = String(folder.uidValidity);
  const restarted = stored !== undefined && stored.uidValidity !== uidValidity;
  const position = restarted ? undefined : stored;
  const since = position?.since;
  const head = position?.walk?.head ?? (await markOf(connection, folder));
  if (!head) return err(new ProviderFailed("The mail server refused the search"));

  const found = folder.exists === 0 ? [] : await changedUids(connection, since, head, readSince);
  if (!found) return err(new ProviderFailed("The mail server refused the search"));
  const below = position?.walk?.below ?? Number.POSITIVE_INFINITY;
  const left = found.filter((uid) => uid < below).sort((a, b) => a - b);
  const page = left.slice(-(options.pageSize ?? DEFAULT_PAGE_SIZE));
  const hasMore = page.length < left.length;

  const pageOptions = { ...options, pastFirstPage: stored !== undefined };
  const messages = await read(connection, page, identity, pageOptions, (id, uid) =>
    hints.remember(path, id, uid),
  );
  return ok({
    messages: messages.filter((m) => isWithin(m.receivedAt, readSince)),
    position: hasMore
      ? { uidValidity, since, walk: { head, below: page[0] as number } }
      : { uidValidity, since: head },
    hasMore,
    restarted,
  });
}

/** Where the folders stand once one page of the folder with this key has been read. */
function after(
  stored: ImapPosition | undefined,
  key: string,
  page: FolderPage | undefined,
  sentKey: string | undefined,
): Pick<ImapPosition, "uidValidity" | "since" | "walk" | "read"> | undefined {
  const inbox = imapId("INBOX");
  const read = { ...stored?.read };
  if (stored?.sent && sentKey !== undefined) read[sentKey] ??= stored.sent;
  if (page && key !== inbox) read[key] = page.position;
  const top = page && key === inbox ? page.position : stored;
  if (!top) return undefined;
  const { uidValidity, since, walk } = top;
  return uidValidity === undefined ? undefined : { uidValidity, since, walk, read };
}

/** INBOX's own position; undefined before its first page. */
function inboxOf(stored: ImapPosition | undefined): ImapFolderPosition | undefined {
  if (stored?.uidValidity === undefined) return undefined;
  const { uidValidity, since, walk } = stored;
  return { uidValidity, since, walk };
}

/** Marks where one folder's page came from. */
export const placed = (
  messages: readonly IncomingMessage[],
  path: string | undefined,
  hints: UidHints,
): IncomingMessage[] =>
  messages.map((message) => ({
    ...message,
    // A copy elsewhere of mail that is in the Inbox, as of mail sent to oneself, leaves it there.
    outOfInbox: path !== "INBOX" && hints.at("INBOX", [message.id]).size === 0,
    trashed: false,
  }));

/** A round still going on, or a new one: INBOX, then each folder that changed. */
async function round(
  connection: ImapConnection,
  folders: Folders,
  stored: ImapPosition | undefined,
  positionOf: (path: string) => ImapFolderPosition | undefined,
) {
  if (stored?.queue?.length) return { queue: stored.queue, counts: stored.folders, left: false };
  // Counted before the walk, so mail that leaves during it is noticed next time.
  const statuses = await folderStatuses(connection, folders);
  const counts = countsOf(statuses);
  const due = folders.kept.filter((path) => {
    const status = statuses.get(imapId(path));
    return path !== "INBOX" && status !== undefined && changed(positionOf(path), status);
  });
  return {
    queue: ["INBOX", ...due].map(imapId),
    counts,
    left:
      stored?.uidValidity !== undefined &&
      (stored.folders === undefined || mailLeft(stored.folders, counts)),
  };
}

/**
 * One page of one folder. A round reads the folders that changed, INBOX first. Mail that left any
 * folder since the last round makes the batch `restarted`: where mail is gets read again.
 */
export async function syncPage(
  connection: ImapConnection,
  cursor: SyncCursor | null,
  identity: Identity,
  options: ImapSyncOptions,
  hints: UidHints,
): Promise<Result<SyncBatch, MailProviderError>> {
  const stored = decodeCursor(cursor) ?? undefined;
  const folders = await readFolders(connection);
  const sentKey = folders.sent === undefined ? undefined : imapId(folders.sent);
  const positionOf = (path: string) => {
    if (path === "INBOX") return inboxOf(stored);
    return stored?.read?.[imapId(path)] ?? (path === folders.sent ? stored?.sent : undefined);
  };

  const { queue, counts, left } = await round(connection, folders, stored, positionOf);
  const [key = "", ...rest] = queue;
  const path = folders.kept.find((each) => imapId(each) === key);
  const page =
    path === undefined
      ? undefined
      : await folderPage(
          connection,
          path,
          positionOf(path),
          identity,
          options,
          hints,
          stored?.readSince ?? null,
        );
  if (page && !page.ok) return page;
  const done = page?.value;
  const position = after(stored, key, done, sentKey);
  if (!position) return err(new ProviderFailed("The mail server has no Inbox"));
  const next = done?.hasMore ? queue : rest;

  return ok({
    messages: placed(done?.messages ?? [], path, hints),
    nextCursor: encodeCursor({
      ...position,
      queue: next,
      folders: counts,
      readSince: stored?.readSince,
    }),
    hasMore: next.length > 0,
    restarted: left || (done?.restarted ?? false),
  });
}
