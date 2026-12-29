import type { MailProviderError } from "@pochimail/actions/ports/mail-commands";
import type { MessageId } from "@pochimail/kernel/ids";
import { ok, type Result } from "@pochimail/kernel/result";
import { senderDisplay } from "@pochimail/mailbox/policies/sender-display";
import type { DisplayFields } from "@pochimail/mailbox/ports/display-fields-reader";
import type { ImapConnection } from "@pochimail/net/egress/imap-connection";
import { findUids, readFolders } from "./folders.ts";

/** Sender names, read live from wherever each message now sits; nothing is kept. */
export async function readDisplayFields(
  connection: ImapConnection,
  ids: readonly string[],
): Promise<Result<readonly DisplayFields[], MailProviderError>> {
  const { archive, trash } = await readFolders(connection);
  const left = new Set(ids as readonly MessageId[]);
  const fields: DisplayFields[] = [];
  for (const path of ["INBOX", archive, trash]) {
    if (path === undefined || left.size === 0) continue;
    const found = await findUids(connection, path, left, true);
    const idOf = new Map([...found].map(([id, uids]) => [uids[0] as number, id]));
    if (idOf.size === 0) continue;
    const listed = await connection.fetchAll(
      [...idOf.keys()],
      { uid: true, envelope: true },
      { uid: true },
    );
    for (const message of listed) {
      const id = idOf.get(message.uid);
      if (id === undefined) continue;
      const from = message.envelope?.from?.[0];
      fields.push({
        id,
        ...senderDisplay(from?.name?.trim() ?? "", from?.address?.toLowerCase() ?? ""),
      });
      left.delete(id);
    }
  }
  return ok(fields);
}
