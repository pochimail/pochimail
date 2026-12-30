import type { MailProviderError } from "@pochimail/actions/ports/mail-commands";
import { ok, type Result } from "@pochimail/kernel/result";
import type { FlaggedIds } from "@pochimail/mailbox/ports/mail-reader";
import type { ImapConnection } from "@pochimail/net/egress/imap-connection";
import { type Identity, IMPORTANT_KEYWORD } from "./mapping.ts";
import { type ImapSyncOptions, readBelow } from "./sync.ts";

export async function flaggedPage(
  connection: ImapConnection,
  below: string | null,
  identity: Identity,
  options: ImapSyncOptions,
): Promise<Result<FlaggedIds, MailProviderError>> {
  const inbox = await connection.mailboxOpen("INBOX", { readOnly: true });
  if (inbox.exists === 0) return ok({ ids: [], next: null });
  const found = await connection.search(
    { or: [{ flagged: true }, { keyword: IMPORTANT_KEYWORD }] },
    { uid: true },
  );
  const page = await readBelow(connection, found, below, identity, options);
  if (!page.ok) return page;
  return ok({ ids: page.value.messages.map((m) => m.id), next: page.value.next });
}
