import type { Database } from "better-sqlite3-multiple-ciphers";
import { z } from "zod";
import { NOT_HANDLED } from "../shared/handled-sql.ts";
import { guard, sqlHelpers } from "../shared/sql.ts";

const row = z.object({ category: z.string(), value: z.number(), missing: z.number() });

/** Emails per type counting only mail with a decision that is not archived or trashed, and the mail without one (a stored label alone is a default, not a type); with `receivedSince`, only mail received from then on. */
export function createTypeCounts(db: Database) {
  const { all } = sqlHelpers(db);
  return {
    countByType: (ws: string, accountIds: readonly string[], receivedSince?: string) =>
      guard(() => {
        const classified: Record<string, number> = {};
        if (accountIds.length === 0) return { classified, unclassified: 0 };
        const marks = accountIds.map(() => "?").join(", ");
        const rows = all(
          `SELECT m.category AS category, count(CASE WHEN ${NOT_HANDLED} THEN d.message_id END) AS value, count(*) - count(d.message_id) AS missing
             FROM message m LEFT JOIN derived d ON d.workspace_id = m.workspace_id AND d.message_id = m.id
            WHERE m.workspace_id = ? AND m.account_id IN (${marks}) AND m.received_at >= ? GROUP BY m.category`,
          ws,
          ...accountIds,
          receivedSince ?? "",
        );
        let unclassified = 0;
        for (const r of rows) {
          const { category, value, missing } = row.parse(r);
          classified[category] = value;
          unclassified += missing;
        }
        return { classified, unclassified };
      }),
  };
}
