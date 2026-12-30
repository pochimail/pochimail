import type { IncomingMessage } from "@pochimail/mailbox/model/message";
import type { Database } from "better-sqlite3-multiple-ciphers";
import { guard } from "../shared/sql.ts";

type Found = readonly Pick<IncomingMessage, "id" | "accountEvent">[];

/** What is learnt later about mail already stored: its account event, and whether it is flagged. */
export function messageMarkWriter(db: Database) {
  const event = db.prepare(
    "UPDATE message SET account_event = ? WHERE workspace_id = ? AND account_id = ? AND id = ?",
  );
  const flag = db.prepare(
    "UPDATE message SET flagged = 1 WHERE workspace_id = ? AND account_id = ? AND id = ?",
  );
  const settle = db.prepare(
    "UPDATE message SET flagged = 0 WHERE workspace_id = ? AND account_id = ? AND flagged IS NULL",
  );
  const events = db.transaction((ws: string, account: string, found: Found) => {
    for (const { id, accountEvent } of found)
      if (accountEvent !== undefined) event.run(accountEvent, ws, account, id);
  });
  const flags = db.transaction((ws: string, account: string, ids: readonly string[]) => {
    for (const id of ids) flag.run(ws, account, id);
  });
  return {
    markAccountEvents: (ws: string, account: string, found: Found) =>
      guard(() => events(ws, account, found)),
    markFlagged: (ws: string, account: string, ids: readonly string[]) =>
      guard(() => flags(ws, account, ids)),
    settleFlagged: (ws: string, account: string) =>
      guard(() => {
        settle.run(ws, account);
      }),
  };
}
