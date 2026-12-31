import type { MailProviderError } from "@pochimail/actions/ports/mail-commands";
import { ok, type Result } from "@pochimail/kernel/result";
import type { FlaggedIds } from "@pochimail/mailbox/ports/mail-reader";
import type { ImapConnection } from "@pochimail/net/egress/imap-connection";
import { type Identity, IMPORTANT_KEYWORD } from "./mapping.ts";
import { searchPage } from "./search.ts";
import type { ImapSyncOptions } from "./sync.ts";

export async function flaggedPage(
  connection: ImapConnection,
  token: string | null,
  identity: Identity,
  options: ImapSyncOptions,
): Promise<Result<FlaggedIds, MailProviderError>> {
  const flagged = async (open: ImapConnection) =>
    (await open.search(
      { or: [{ flagged: true }, { keyword: IMPORTANT_KEYWORD }] },
      { uid: true },
    )) || false;
  const page = await searchPage(connection, flagged, token, identity, options);
  if (!page.ok) return page;
  return ok({ ids: page.value.messages.map((m) => m.id), next: page.value.next });
}
