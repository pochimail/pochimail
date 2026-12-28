import { SERVICE_LEVELS } from "@pochimail/cleanup/policies/service-level";
import type { ServiceChoiceRepository } from "@pochimail/cleanup/ports/service-choice-repository";
import { accountIdSchema } from "@pochimail/kernel/schemas";
import type { Database } from "better-sqlite3-multiple-ciphers";
import { z } from "zod";
import { guard, sqlHelpers } from "../shared/sql.ts";

const choiceRow = z.object({
  account_id: accountIdSchema,
  domain: z.string(),
  level: z.enum(SERVICE_LEVELS).nullable(),
  pinned: z.number(),
});

export function createServiceChoiceRepository(db: Database): ServiceChoiceRepository {
  const { all, run } = sqlHelpers(db);
  return {
    list: async (ws, accountIds) =>
      guard(() =>
        all(
          `SELECT account_id, domain, level, pinned FROM service_choice
           WHERE workspace_id = ? AND account_id IN (SELECT value FROM json_each(?))
           ORDER BY account_id, domain`,
          ws,
          JSON.stringify(accountIds),
        ).map((r) => {
          const row = choiceRow.parse(r);
          return {
            accountId: row.account_id,
            domain: row.domain,
            level: row.level,
            pinned: row.pinned === 1,
          };
        }),
      ),
    save: async (ws, choice) =>
      guard(() => {
        run(
          `INSERT INTO service_choice (workspace_id, account_id, domain, level, pinned)
           VALUES (?, ?, ?, ?, ?) ON CONFLICT (workspace_id, account_id, domain)
           DO UPDATE SET level = excluded.level, pinned = excluded.pinned`,
          ws,
          choice.accountId,
          choice.domain,
          choice.level,
          Number(choice.pinned),
        );
      }),
    remove: async (ws, accountId, domain) =>
      guard(() => {
        run(
          "DELETE FROM service_choice WHERE workspace_id = ? AND account_id = ? AND domain = ?",
          ws,
          accountId,
          domain,
        );
      }),
  };
}
