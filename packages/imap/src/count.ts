import type { MailProviderError } from "@pochimail/actions/ports/mail-commands";
import { ProviderFailed } from "@pochimail/kernel/errors";
import type { MessageId } from "@pochimail/kernel/ids";
import { err, ok, type Result } from "@pochimail/kernel/result";
import { isWithin } from "@pochimail/mailbox/policies/read-depth";
import type { MailCountPage, ReadSince } from "@pochimail/mailbox/ports/mail-history";
import type { ImapConnection } from "@pochimail/net/egress/imap-connection";
import { ENVELOPE, readFolders } from "./folders.ts";
import { type Identity, toIncoming } from "./mapping.ts";
import { fetchReadable } from "./readable.ts";
import { searchDates } from "./sync.ts";

const BATCH = 1_000;

/** The one date that takes in all the others; null when one of them is everything. */
const oldestOf = (since: readonly ReadSince[]): ReadSince =>
  since.includes(null) ? null : ([...since].sort()[0] ?? null);

/**
 * Every folder that is read, in one call. A search counts a copy twice and compares whole days,
 * so envelopes are fetched, mapped as a read maps them, and dropped: one id is one email.
 */
export async function countSince(
  connection: ImapConnection,
  since: readonly ReadSince[],
  identity: Identity,
): Promise<Result<MailCountPage, MailProviderError>> {
  const { kept } = await readFolders(connection);
  const received = new Map<MessageId, string>();
  const query = searchDates(oldestOf(since));
  for (const path of kept) {
    const { exists } = await connection.mailboxOpen(path, { readOnly: true });
    if (exists === 0) continue;
    const uids = await connection.search({ all: true, ...query }, { uid: true });
    if (!uids) return err(new ProviderFailed("The mail server refused the search"));
    for (let start = 0; start < uids.length; start += BATCH) {
      const batch = uids.slice(start, start + BATCH);
      const { fetched } = await fetchReadable(connection, batch, ENVELOPE);
      for (const raw of fetched) {
        const message = toIncoming(raw, identity);
        if (message) received.set(message.id, message.receivedAt);
      }
    }
  }
  const dates = [...received.values()];
  return ok({
    depths: since.map((date) => ({
      found: dates.filter((receivedAt) => isWithin(receivedAt, date)).length,
      final: true,
    })),
    perMinute: null,
    next: null,
  });
}
