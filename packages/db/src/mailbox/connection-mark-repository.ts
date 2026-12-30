import { accountIdSchema } from "@pochimail/kernel/schemas";
import { CONNECTION_MARKS } from "@pochimail/mailbox/policies/connections";
import type { ConnectionMarkRepository } from "@pochimail/mailbox/ports/connection-mark-repository";
import type { Database } from "better-sqlite3-multiple-ciphers";
import { z } from "zod";
import { guard, sqlHelpers } from "../shared/sql.ts";

const markRow = z.object({
  account_id: accountIdSchema,
  domain: z.string(),
  status: z.enum(CONNECTION_MARKS),
});

export function createConnectionMarkRepository(db: Database): ConnectionMarkRepository {
  const { all, run } = sqlHelpers(db);
  return {
    list: async (ws, accountIds) =>
      guard(() =>
        all(
          `SELECT account_id, domain, status FROM service_choice
           WHERE workspace_id = ? AND account_id IN (SELECT value FROM json_each(?))
             AND status IS NOT NULL
           ORDER BY account_id, domain`,
          ws,
          JSON.stringify(accountIds),
        ).map((r) => {
          const row = markRow.parse(r);
          return { accountId: row.account_id, domain: row.domain, mark: row.status };
        }),
      ),
    set: async (ws, { accountId, domain, mark }) =>
      guard(() => {
        if (mark === null)
          run(
            "UPDATE service_choice SET status = NULL WHERE workspace_id = ? AND account_id = ? AND domain = ?",
            ws,
            accountId,
            domain,
          );
        else
          run(
            `INSERT INTO service_choice (workspace_id, account_id, domain, pinned, status)
             VALUES (?, ?, ?, 0, ?) ON CONFLICT (workspace_id, account_id, domain)
             DO UPDATE SET status = excluded.status`,
            ws,
            accountId,
            domain,
            mark,
          );
      }),
  };
}
