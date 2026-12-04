import type { MailboxFacts } from "@pochimail/cleanup/ports/mailbox-facts";
import { messageIdSchema } from "@pochimail/kernel/schemas";
import type { Database } from "better-sqlite3-multiple-ciphers";
import { guard, sqlHelpers } from "../shared/sql.ts";

/** Mail left out of the review lists and counts: archived, or in the Trash. Alias `m` is the message. */
const HANDLED = "(m.archived IS 1 OR m.trashed IS 1)";
export const NOT_HANDLED = "(m.archived IS NOT 1 AND m.trashed IS NOT 1)";

export function handledOver(db: Database): Pick<MailboxFacts, "handledAmong"> {
  const { all } = sqlHelpers(db);
  return {
    handledAmong: async (ws, ids) =>
      guard(() =>
        all(
          `SELECT m.id AS id FROM message m
           WHERE m.workspace_id = ? AND m.id IN (SELECT value FROM json_each(?)) AND ${HANDLED}`,
          ws,
          JSON.stringify(ids),
        ).map((r) => messageIdSchema.parse(r.id)),
      ),
  };
}
