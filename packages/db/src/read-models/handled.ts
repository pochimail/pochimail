import type { MailboxFacts } from "@pochimail/cleanup/ports/mailbox-facts";
import { messageIdSchema } from "@pochimail/kernel/schemas";
import type { Database } from "better-sqlite3-multiple-ciphers";
import { HANDLED } from "../shared/handled-sql.ts";
import { NOT_OWN } from "../shared/own-mail-sql.ts";
import { guard, sqlHelpers } from "../shared/sql.ts";
import { LEFT_SENDER } from "./sender-group-sql.ts";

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

function amongOver(db: Database, condition: string) {
  const { all } = sqlHelpers(db);
  return async (ws: string, ids: readonly string[]) =>
    guard(
      () =>
        new Set(
          all(
            `SELECT m.id AS id FROM message m
             WHERE m.workspace_id = ? AND m.id IN (SELECT value FROM json_each(?)) AND ${condition}`,
            ws,
            JSON.stringify(ids),
          ).map((r) => messageIdSchema.parse(r.id)),
        ),
    );
}

/** Which of these messages come from a sender already unsubscribed. */
export const leftSenderMailOver = (db: Database) => amongOver(db, LEFT_SENDER);

/** Which of these messages the account's owner wrote. */
export const ownMailOver = (db: Database) => amongOver(db, `NOT ${NOT_OWN}`);
