import type { MailProviderError } from "@pochimail/actions/ports/mail-commands";
import { ProviderFailed } from "@pochimail/kernel/errors";
import { err, ok, type Result } from "@pochimail/kernel/result";
import type { IncomingMessage } from "@pochimail/mailbox/model/message";
import type { SyncBatch, SyncCursor } from "@pochimail/mailbox/ports/mail-reader";
import type { ImapConnection } from "@pochimail/net/egress/imap-connection";
import { decodeCursor, encodeCursor, type ImapMark } from "./cursor.ts";
import { type Identity, SYNC_HEADERS, toIncoming } from "./mapping.ts";

export interface ImapSyncOptions {
  readonly pageSize?: number;
  readonly onSkipped?: (count: number) => void;
}

const DEFAULT_PAGE_SIZE = 500;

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

/** One page of the walk through INBOX, newest first. */
export async function syncPage(
  connection: ImapConnection,
  cursor: SyncCursor | null,
  identity: Identity,
  options: ImapSyncOptions,
): Promise<Result<SyncBatch, MailProviderError>> {
  const inbox = await connection.mailboxOpen("INBOX", { readOnly: true });
  const uidValidity = String(inbox.uidValidity);
  const stored = decodeCursor(cursor);
  const restarted = stored !== null && stored.uidValidity !== uidValidity;
  const position = restarted ? null : stored;
  const since = position?.since;
  const head = position?.walk?.head ?? {
    uidNext: inbox.uidNext,
    modseq: String(inbox.noModseq ? 0 : (inbox.highestModseq ?? 0)),
  };

  const found = inbox.exists === 0 ? [] : await changedUids(connection, since, head);
  if (!found) return err(new ProviderFailed("The mail server refused the search"));
  const below = position?.walk?.below ?? Number.POSITIVE_INFINITY;
  const left = found.filter((uid) => uid < below).sort((a, b) => a - b);
  const page = left.slice(-(options.pageSize ?? DEFAULT_PAGE_SIZE));
  const hasMore = page.length < left.length;

  const fetched =
    page.length === 0
      ? []
      : await connection.fetchAll(
          page,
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
    if (message) messages.push(message);
  }
  if (messages.length < fetched.length) options.onSkipped?.(fetched.length - messages.length);

  return ok({
    messages,
    nextCursor: encodeCursor(
      hasMore
        ? { uidValidity, since, walk: { head, below: page[0] as number } }
        : { uidValidity, since: head },
    ),
    hasMore,
    restarted,
  });
}
