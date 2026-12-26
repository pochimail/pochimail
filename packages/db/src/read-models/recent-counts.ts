import { AUTOMATIC_BATCH_PREFIX } from "@pochimail/actions/policies/accepted-senders";
import type { MailboxFacts } from "@pochimail/cleanup/ports/mailbox-facts";
import type { Database } from "better-sqlite3-multiple-ciphers";
import { z } from "zod";
import { guard, sqlHelpers } from "../shared/sql.ts";

const recentRow = z.object({
  received: z.number(),
  archived: z.number(),
  autoArchived: z.number(),
  trashed: z.number(),
  unsubscribed: z.number(),
});

export function recentCountsOver(db: Database): Pick<MailboxFacts, "recentCounts"> {
  const { one } = sqlHelpers(db);
  return {
    recentCounts: async (ws, accountIds, since) =>
      guard(() => {
        if (accountIds.length === 0)
          return { received: 0, archived: 0, autoArchived: 0, trashed: 0, unsubscribed: 0 };
        const marks = accountIds.map(() => "?").join(", ");
        return recentRow.parse(
          one(
            `WITH handled AS (
               SELECT l.command_kind AS kind,
                 sum(l.message_count) - coalesce((
                   SELECT sum(u.message_count) FROM action_log u
                   WHERE u.workspace_id = l.workspace_id AND u.action_id = l.action_id AND u.outcome = 'undone'
                 ), 0) AS emails,
                 coalesce(substr(l.batch_id, 1, ?) = ?, 0) AS automatic FROM action_log l
               WHERE l.workspace_id = ? AND l.account_id IN (${marks}) AND l.outcome = 'applied' AND l.at >= ?
                 AND l.command_kind IN ('archive', 'trash', 'unsubscribe')
               GROUP BY l.action_id, l.command_kind
             )
             SELECT
               (SELECT count(*) FROM message
                 WHERE workspace_id = ? AND account_id IN (${marks}) AND received_at >= ?) AS received,
               coalesce((SELECT sum(emails) FROM handled WHERE kind = 'archive' AND NOT automatic), 0) AS archived,
               coalesce((SELECT sum(emails) FROM handled WHERE kind = 'archive' AND automatic), 0) AS autoArchived,
               coalesce((SELECT sum(emails) FROM handled WHERE kind = 'trash'), 0) AS trashed,
               (SELECT count(*) FROM handled WHERE kind = 'unsubscribe') AS unsubscribed`,
            AUTOMATIC_BATCH_PREFIX.length,
            AUTOMATIC_BATCH_PREFIX,
            ws,
            ...accountIds,
            since,
            ws,
            ...accountIds,
            since,
          ),
        );
      }),
  };
}
