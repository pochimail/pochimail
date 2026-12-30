import { accountIdSchema } from "@pochimail/kernel/schemas";
import type { ConnectionDismissalRepository } from "@pochimail/mailbox/ports/connection-dismissal-repository";
import type { Database } from "better-sqlite3-multiple-ciphers";
import { z } from "zod";
import { guard, sqlHelpers } from "../shared/sql.ts";

const dismissalRow = z.object({ account_id: accountIdSchema, domain: z.string() });

export function createConnectionDismissalRepository(db: Database): ConnectionDismissalRepository {
  const { all, run } = sqlHelpers(db);
  return {
    list: async (ws, accountIds) =>
      guard(() =>
        all(
          `SELECT account_id, domain FROM connection_dismissal
           WHERE workspace_id = ? AND account_id IN (SELECT value FROM json_each(?))
           ORDER BY account_id, domain`,
          ws,
          JSON.stringify(accountIds),
        ).map((r) => {
          const row = dismissalRow.parse(r);
          return { accountId: row.account_id, domain: row.domain };
        }),
      ),
    add: async (ws, { accountId, domain }) =>
      guard(() => {
        run(
          `INSERT OR IGNORE INTO connection_dismissal (workspace_id, account_id, domain)
           VALUES (?, ?, ?)`,
          ws,
          accountId,
          domain,
        );
      }),
    remove: async (ws, { accountId, domain }) =>
      guard(() => {
        run(
          "DELETE FROM connection_dismissal WHERE workspace_id = ? AND account_id = ? AND domain = ?",
          ws,
          accountId,
          domain,
        );
      }),
  };
}
