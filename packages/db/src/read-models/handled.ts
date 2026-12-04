import type { MailboxFacts } from "@pochimail/cleanup/ports/mailbox-facts";
import { messageIdSchema } from "@pochimail/kernel/schemas";
import type { Database } from "better-sqlite3-multiple-ciphers";
import { HANDLED } from "../shared/handled-sql.ts";
import { guard, sqlHelpers } from "../shared/sql.ts";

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
