import type { MailProviderError } from "@pochimail/actions/ports/mail-commands";
import { ProviderFailed } from "@pochimail/kernel/errors";
import { err, ok, type Result } from "@pochimail/kernel/result";
import type { IncomingMessage } from "@pochimail/mailbox/model/message";
import { isWithin } from "@pochimail/mailbox/policies/read-depth";
import type { SyncBatch, SyncCursor } from "@pochimail/mailbox/ports/mail-reader";
import type { ImapConnection } from "@pochimail/net/egress/imap-connection";
import { decodeCursor, encodeCursor, type ImapPosition } from "./cursor.ts";
import { readFolders } from "./folders.ts";
import type { UidHints } from "./hints.ts";
import { type Identity, imapId } from "./mapping.ts";
import {
  DEFAULT_PAGE_SIZE,
  type ImapSyncOptions,
  placed,
  read,
  searchDates,
  syncPage,
} from "./sync.ts";

type Back = NonNullable<ImapPosition["back"]>;

/** One page of one folder walked again, for the mail between the new date and the old one. */
async function backPage(
  connection: ImapConnection,
  position: ImapPosition,
  back: Back,
  identity: Identity,
  options: ImapSyncOptions,
  hints: UidHints,
): Promise<Result<SyncBatch, MailProviderError>> {
  const [head, ...rest] = back.left;
  const since = position.readSince ?? null;
  const batch = (messages: readonly IncomingMessage[], left: Back["left"]) => {
    const { back: _, ...after } = position;
    const next = left.length === 0 ? after : { ...after, back: { ...back, left } };
    // The usual round follows, for what arrived meanwhile.
    return ok({ messages, nextCursor: encodeCursor(next), hasMore: true, restarted: false });
  };
  const { kept } = await readFolders(connection);
  const path = kept.find((each) => imapId(each) === head?.key);
  if (head === undefined || path === undefined) return batch([], rest);

  await connection.mailboxOpen(path, { readOnly: true });
  const found = await connection.search(
    { all: true, ...searchDates(since, back.before) },
    { uid: true },
  );
  if (!found) return err(new ProviderFailed("The mail server refused the search"));
  const unread = found
    .filter((uid) => uid < (head.below ?? Number.POSITIVE_INFINITY))
    .sort((a, b) => a - b);
  const page = unread.slice(-(options.pageSize ?? DEFAULT_PAGE_SIZE));
  const messages = await read(
    connection,
    page,
    identity,
    { ...options, pastFirstPage: true },
    (id, uid) => hints.remember(path, id, uid),
  );
  const older = messages.filter(
    (m) => isWithin(m.receivedAt, since) && !isWithin(m.receivedAt, back.before),
  );
  return batch(
    placed(older, path, hints),
    page.length < unread.length ? [{ key: head.key, below: page[0] }, ...rest] : rest,
  );
}

/** Older mail asked for is read first, then the usual round. */
export function syncFrom(
  connection: ImapConnection,
  cursor: SyncCursor | null,
  identity: Identity,
  options: ImapSyncOptions,
  hints: UidHints,
): Promise<Result<SyncBatch, MailProviderError>> {
  const position = decodeCursor(cursor);
  return position?.back === undefined
    ? syncPage(connection, cursor, identity, options, hints)
    : backPage(connection, position, position.back, identity, options, hints);
}
