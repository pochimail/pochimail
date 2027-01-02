import type { MailProviderError } from "@pochimail/actions/ports/mail-commands";
import { ProviderFailed } from "@pochimail/kernel/errors";
import { err, ok, type Result } from "@pochimail/kernel/result";
import type { MailCountPage, ReadSince } from "@pochimail/mailbox/ports/mail-history";
import type { ImapConnection } from "@pochimail/net/egress/imap-connection";
import { readFolders } from "./folders.ts";
import type { Identity } from "./mapping.ts";
import { DEFAULT_PAGE_SIZE, read } from "./sync.ts";

/**
 * No limit is published, so the pace is timed: the headers of the newest mail are fetched as a read
 * would, and dropped.
 */
async function paceOf(
  connection: ImapConnection,
  path: string,
  identity: Identity,
): Promise<number> {
  await connection.mailboxOpen(path, { readOnly: true });
  const found = (await connection.search({ all: true }, { uid: true })) || [];
  const newest = found.sort((a, b) => a - b).slice(-DEFAULT_PAGE_SIZE);
  const started = performance.now();
  await read(connection, newest, identity, { pastFirstPage: true });
  const elapsed = Math.max(performance.now() - started, 1);
  return Math.max(1, Math.round((newest.length * 60_000) / elapsed));
}

/**
 * Every folder that is read, in one call. A message in two folders counts twice, and the server
 * compares whole days, so the figures are close rather than exact.
 */
export async function countSince(
  connection: ImapConnection,
  since: readonly ReadSince[],
  identity: Identity,
): Promise<Result<MailCountPage, MailProviderError>> {
  const { kept } = await readFolders(connection);
  const found = since.map(() => 0);
  let largest = { path: "INBOX", holds: 0 };
  for (const path of kept) {
    const { exists } = await connection.mailboxOpen(path, { readOnly: true });
    if (exists === 0) continue;
    if (exists > largest.holds) largest = { path, holds: exists };
    for (const [i, date] of since.entries()) {
      const matched =
        date === null
          ? undefined
          : await connection.search({ since: new Date(date) }, { uid: true });
      if (matched === false) return err(new ProviderFailed("The mail server refused the search"));
      found[i] = (found[i] ?? 0) + (matched?.length ?? exists);
    }
  }
  return ok({
    depths: found.map((count) => ({ found: count, final: true })),
    perMinute: await paceOf(connection, largest.path, identity),
    next: null,
  });
}
