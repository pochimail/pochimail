import type { MailboxFacts } from "@pochimail/cleanup/ports/mailbox-facts";
import { messageIdSchema } from "@pochimail/kernel/schemas";
import type { Database } from "better-sqlite3-multiple-ciphers";
import { guard, sqlHelpers } from "../shared/sql.ts";

/** Per message, its latest executed trash or untrash effect (an undone entry's command is the inverse that ran). Binds the workspace once. */
export const LATEST_TRASH_EFFECT = `SELECT je.value AS message_id, l.command_kind AS kind,
    row_number() OVER (PARTITION BY je.value ORDER BY l.seq DESC) AS rn
  FROM action_log l, json_each(l.command, '$.messageIds') je
  WHERE l.workspace_id = ? AND l.command IS NOT NULL
    AND l.outcome IN ('applied', 'undone') AND l.command_kind IN ('trash', 'untrash')`;

const TRASHED = `SELECT message_id FROM (${LATEST_TRASH_EFFECT}) WHERE rn = 1 AND kind = 'trash' AND message_id IS NOT NULL`;

/** Mail left out of the review lists and counts: archived, or in the Trash. Alias `m` is the message; binds the workspace once. */
const HANDLED = `(m.archived IS 1 OR m.id IN (${TRASHED}))`;
export const NOT_HANDLED = `(m.archived IS NOT 1 AND m.id NOT IN (${TRASHED}))`;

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
          ws,
        ).map((r) => messageIdSchema.parse(r.id)),
      ),
  };
}
