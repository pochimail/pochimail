import type { MailboxFacts } from "@pochimail/cleanup/ports/mailbox-facts";
import type { Database } from "better-sqlite3-multiple-ciphers";
import { z } from "zod";
import { HANDLED } from "../shared/handled-sql.ts";
import { guard, sqlHelpers } from "../shared/sql.ts";

const monthRow = z.object({
  category: z.string(),
  month: z.string(),
  emails: z.number(),
  handled: z.number(),
});

/**
 * The Overview's mailbox over time: one aggregate over the decided mail (the sidebar's rule), grouped by type and by
 * the UTC month of `received_at`. Handled mail (archived or in the Trash) stays in, counted apart.
 */
export function monthlyCountsOver(db: Database): Pick<MailboxFacts, "monthlyCounts"> {
  const { all } = sqlHelpers(db);
  return {
    monthlyCounts: async (ws, accountIds) =>
      guard(() => {
        if (accountIds.length === 0) return [];
        const marks = accountIds.map(() => "?").join(", ");
        return all(
          `SELECT m.category AS category, substr(m.received_at, 1, 7) AS month, count(*) AS emails,
             coalesce(sum(CASE WHEN ${HANDLED} THEN 1 ELSE 0 END), 0) AS handled
           FROM message m
             JOIN derived d ON d.workspace_id = m.workspace_id AND d.message_id = m.id
           WHERE m.workspace_id = ? AND m.account_id IN (${marks})
           GROUP BY m.category, month`,
          ws,
          ...accountIds,
        ).map((r) => monthRow.parse(r));
      }),
  };
}
