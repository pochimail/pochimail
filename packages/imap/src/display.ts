import type { MailProviderError } from "@pochimail/actions/ports/mail-commands";
import { ok, type Result } from "@pochimail/kernel/result";
import { senderDisplay } from "@pochimail/mailbox/policies/sender-display";
import type { DisplayFields } from "@pochimail/mailbox/ports/display-fields-reader";
import type { ImapConnection } from "@pochimail/net/egress/imap-connection";
import { locate } from "./folders.ts";

/** Sender names, read live from wherever each message now sits; nothing is kept. */
export async function readDisplayFields(
  connection: ImapConnection,
  ids: readonly string[],
): Promise<Result<readonly DisplayFields[], MailProviderError>> {
  const fields: DisplayFields[] = [];
  for await (const idOf of locate(connection, ids)) {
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
