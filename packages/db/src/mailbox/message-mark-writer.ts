import { messageIdSchema } from "@pochimail/kernel/schemas";
import type { IncomingMessage } from "@pochimail/mailbox/model/message";
import type { MailboxPlace } from "@pochimail/mailbox/ports/mail-reader";
import type { Database } from "better-sqlite3-multiple-ciphers";
import { z } from "zod";
import { guard } from "../shared/sql.ts";

type Places = Readonly<Record<MailboxPlace, readonly string[]>>;
const idRow = z.object({ id: messageIdSchema });
type Found = readonly Pick<IncomingMessage, "id" | "accountEvent">[];

/** What is learnt later about mail already stored: its account event, whether it is flagged, and where it is. */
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
  const trash = db.prepare(
    "UPDATE message SET trashed = 1 WHERE workspace_id = ? AND account_id = ? AND id = ?",
  );
  const trashes = db.transaction((ws: string, account: string, ids: readonly string[]) => {
    for (const id of ids) trash.run(ws, account, id);
  });
  // Only a trashed mark older than the listings is cleared by them.
  const stillTrashed =
    "CASE WHEN id IN (SELECT value FROM json_each(?)) THEN 0 ELSE coalesce(trashed, 0) END";
  const trashedIds = db.prepare(
    "SELECT id FROM message WHERE workspace_id = ? AND account_id = ? AND trashed = 1",
  );
  const inbox = db.prepare(
    `UPDATE message SET out_of_inbox = 0, trashed = ${stillTrashed}
     WHERE workspace_id = ? AND account_id = ? AND id IN (SELECT value FROM json_each(?))`,
  );
  const kept = db.prepare(
    `UPDATE message SET out_of_inbox = 1, trashed = ${stillTrashed}
     WHERE workspace_id = ? AND account_id = ? AND id IN (SELECT value FROM json_each(?))
       AND id NOT IN (SELECT value FROM json_each(?))`,
  );
  const binned = db.prepare(
    `UPDATE message SET trashed = 1
     WHERE workspace_id = ? AND account_id = ? AND id IN (SELECT value FROM json_each(?))`,
  );
  const unlisted = db.prepare(
    `SELECT id FROM message WHERE workspace_id = ? AND account_id = ? AND trashed IS NOT 1
       AND id NOT IN (SELECT value FROM json_each(?))`,
  );
  const places = db.transaction(
    (ws: string, account: string, found: Places, restorable: readonly string[]) => {
      const inInbox = JSON.stringify(found.inbox);
      const stale = JSON.stringify(restorable);
      inbox.run(stale, ws, account, inInbox);
      kept.run(stale, ws, account, JSON.stringify(found.kept), inInbox);
      binned.run(ws, account, JSON.stringify(found.trash));
      const listed = JSON.stringify([...found.inbox, ...found.kept, ...found.trash]);
      return unlisted.all(ws, account, listed).map((r) => idRow.parse(r).id);
    },
  );
  const events = db.transaction((ws: string, account: string, found: Found) => {
    for (const { id, accountEvent } of found)
      if (accountEvent !== undefined) event.run(accountEvent, ws, account, id);
  });
  const flags = db.transaction((ws: string, account: string, ids: readonly string[]) => {
    for (const id of ids) flag.run(ws, account, id);
  });
  const unreadable = db.prepare(
    `UPDATE message SET unreadable_at = ?
     WHERE workspace_id = ? AND id IN (SELECT value FROM json_each(?))`,
  );
  return {
    markUnreadable: (ws: string, ids: readonly string[], at: string) =>
      guard(() => {
        unreadable.run(at, ws, JSON.stringify(ids));
      }),
    markAccountEvents: (ws: string, account: string, found: Found) =>
      guard(() => events(ws, account, found)),
    markFlagged: (ws: string, account: string, ids: readonly string[]) =>
      guard(() => flags(ws, account, ids)),
    settleFlagged: (ws: string, account: string) =>
      guard(() => {
        settle.run(ws, account);
      }),
    markTrashed: (ws: string, account: string, ids: readonly string[]) =>
      guard(() => trashes(ws, account, ids)),
    listTrashedIds: (ws: string, account: string) =>
      guard(() => trashedIds.all(ws, account).map((r) => idRow.parse(r).id)),
    applyMailboxState: (
      ws: string,
      account: string,
      found: Places,
      restorable: readonly string[],
    ) => guard(() => places(ws, account, found, restorable)),
  };
}
