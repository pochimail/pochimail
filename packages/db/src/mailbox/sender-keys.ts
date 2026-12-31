import type { AccountId, MessageId } from "@pochimail/kernel/ids";
import type { Database } from "better-sqlite3-multiple-ciphers";
import { CHUNK, guard, sqlHelpers } from "../shared/sql.ts";
import { text } from "../shared/values.ts";

/** Sender and account of many messages, in chunks that stay within SQLite's parameter limit. */
export function senderKeysReader(db: Database) {
  const { all } = sqlHelpers(db);
  return (ws: string, ids: readonly string[]) =>
    guard(() => {
      const found: { id: MessageId; accountId: AccountId; senderHash: string }[] = [];
      for (let i = 0; i < ids.length; i += CHUNK) {
        const some = ids.slice(i, i + CHUNK);
        for (const r of all(
          `SELECT id, account_id, sender_hash FROM message INDEXED BY sqlite_autoindex_message_1
           WHERE workspace_id = ? AND id IN (${some.map(() => "?").join(", ")})`,
          ws,
          ...some,
        ))
          found.push({
            id: text(r.id) as MessageId,
            accountId: text(r.account_id) as AccountId,
            senderHash: text(r.sender_hash),
          });
      }
      return found;
    });
}
