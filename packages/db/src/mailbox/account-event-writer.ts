import type { IncomingMessage } from "@pochimail/mailbox/model/message";
import type { Database } from "better-sqlite3-multiple-ciphers";

type Found = readonly Pick<IncomingMessage, "id" | "accountEvent">[];

export function accountEventWriter(
  db: Database,
): (ws: string, account: string, found: Found) => void {
  const mark = db.prepare(
    "UPDATE message SET account_event = ? WHERE workspace_id = ? AND account_id = ? AND id = ?",
  );
  return db.transaction((ws: string, account: string, found: Found) => {
    for (const { id, accountEvent } of found)
      if (accountEvent !== undefined) mark.run(accountEvent, ws, account, id);
  });
}
