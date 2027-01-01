import type { MailProviderError } from "@pochimail/actions/ports/mail-commands";
import type { MessageId } from "@pochimail/kernel/ids";
import { ok, type Result } from "@pochimail/kernel/result";
import { senderDisplay } from "@pochimail/mailbox/policies/sender-display";
import type { DisplayFields } from "@pochimail/mailbox/ports/display-fields-reader";
import type { ImapConnection } from "@pochimail/net/egress/imap-connection";
import { byUid, locate, storedFolders } from "./folders.ts";
import type { UidHints } from "./hints.ts";

/** Sender names, read live from wherever each message now sits; nothing is kept. */
export async function readDisplayFields(
  connection: ImapConnection,
  ids: readonly string[],
  hints: UidHints,
): Promise<Result<readonly DisplayFields[], MailProviderError>> {
  const fields: DisplayFields[] = [];
  const folders = await storedFolders(connection);
  for await (const found of locate(connection, folders, ids as MessageId[], hints, true)) {
    const idOf = byUid(found);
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
    }
  }
  return ok(fields);
}

/** The Message-ID header of one message, which a mail app finds it by; nothing is kept. */
export async function readMessageId(
  connection: ImapConnection,
  id: MessageId,
  hints: UidHints,
): Promise<Result<string | null, MailProviderError>> {
  const folders = await storedFolders(connection);
  for await (const found of locate(connection, folders, [id], hints, true)) {
    const uids = [...byUid(found).keys()];
    const [message] = await connection.fetchAll(uids, { uid: true, envelope: true }, { uid: true });
    return ok(message?.envelope?.messageId?.trim() || null);
  }
  return ok(null);
}
