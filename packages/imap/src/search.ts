import type { MailProviderError } from "@pochimail/actions/ports/mail-commands";
import { ProviderFailed } from "@pochimail/kernel/errors";
import { err, ok, type Result } from "@pochimail/kernel/result";
import type { MailMatches } from "@pochimail/mailbox/ports/mail-reader";
import type { ImapConnection } from "@pochimail/net/egress/imap-connection";
import { readFolders } from "./folders.ts";
import { type Identity, imapId } from "./mapping.ts";
import { type ImapSyncOptions, read } from "./sync.ts";

const PAGE_SIZE = 200;
// Some servers limit the length of a command or how deep an OR nests.
const TERMS_PER_SEARCH = 10;

/** The matching UIDs of the open folder; false when the server refuses. */
export type Find = (connection: ImapConnection) => Promise<number[] | false>;

export const bySubject =
  (terms: readonly string[]): Find =>
  async (connection) => {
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
  };

export const bySender =
  (domain: string): Find =>
  async (connection) =>
    (await connection.search({ from: domain }, { uid: true })) || false;

/** Where a page token points. A bare number, from an earlier release, is in INBOX. */
function placeOf(kept: readonly string[], page: string | null) {
  if (page === null) return { at: 0, limit: Number.POSITIVE_INFINITY };
  const [first = "", second] = page.split(":");
  const [key, below] = second === undefined ? [imapId("INBOX"), first] : [first, second];
  const at = kept.findIndex((path) => imapId(path) === key);
  // A folder that is gone holds nothing more to find: its number says nothing in another.
  if (at < 0 || below === "") return { at: Math.max(at, 0), limit: Number.POSITIVE_INFINITY };
  return { at, limit: Number(below) };
}

/**
 * One page of what `find` matches, folder after folder, newest first in each. A page token is the
 * folder's hash and the last UID read.
 */
export async function searchPage(
  connection: ImapConnection,
  find: Find,
  page: string | null,
  identity: Identity,
  options: ImapSyncOptions,
): Promise<Result<MailMatches, MailProviderError>> {
  const { kept } = await readFolders(connection);
  const from = placeOf(kept, page);
  let { limit } = from;

  for (let at = from.at; at < kept.length; at++) {
    const path = kept[at] as string;
    const folder = await connection.mailboxOpen(path, { readOnly: true });
    const found = folder.exists === 0 ? [] : await find(connection);
    if (!found) return err(new ProviderFailed("The mail server refused the search"));
    const left = found.filter((uid) => uid < limit).sort((a, b) => a - b);
    limit = Number.POSITIVE_INFINITY;
    if (left.length === 0) continue;
    const uids = left.slice(-PAGE_SIZE);
    const following = kept[at + 1];
    let next = following === undefined ? null : `${imapId(following)}:`;
    if (uids.length < left.length) next = `${imapId(path)}:${uids[0]}`;
    const pageOptions = { ...options, pastFirstPage: page !== null };
    return ok({ messages: await read(connection, uids, identity, pageOptions), next });
  }
  return ok({ messages: [], next: null });
}
