import type { MailboxFacts } from "@pochimail/cleanup/ports/mailbox-facts";
import { messageIdSchema } from "@pochimail/kernel/schemas";
import type { Database } from "better-sqlite3-multiple-ciphers";
import { z } from "zod";
import { guard, sqlHelpers } from "../shared/sql.ts";

const groupRow = z.object({
  sender_hash: z.string(),
  latest_id: messageIdSchema,
  n: z.number(),
  last_at: z.string(),
  size: z.number().nullable(),
  suspicious: z.number(),
  protecting: z.number(),
});

/**
 * The review lists' senders (one entry per sender of one type), aggregated in SQL: counts, dates and flags from
 * the stored rows, never a message at a time. Only mail with a decision counts, like the sidebar. The one `max()`
 * makes SQLite hand back the id of the newest message beside it.
 */
export function senderGroupsOver(
  db: Database,
): Pick<MailboxFacts, "senderGroups" | "messageIdsOfSenders"> {
  const { all } = sqlHelpers(db);
  return {
    senderGroups: async (ws, accountId, q) =>
      guard(() =>
        all(
          `WITH g AS (
             SELECT m.sender_hash AS sender_hash, m.id AS latest_id, count(*) AS n,
               max(m.received_at) AS last_at, sum(m.size) AS size,
               sum(m.suspicious_reason_code IS NOT NULL) AS suspicious,
               sum(EXISTS (SELECT 1 FROM signal s
                 WHERE s.workspace_id = m.workspace_id AND s.message_id = m.id
                   AND s.kind IN (SELECT value FROM json_each(?)))) AS protecting
             FROM message m
             JOIN derived d ON d.workspace_id = m.workspace_id AND d.message_id = m.id
             WHERE m.workspace_id = ? AND m.account_id = ? AND m.category = ?
             GROUP BY m.sender_hash
           )
           SELECT * FROM g
           WHERE ? IS NULL OR last_at < ? OR (last_at = ? AND sender_hash > ?)
           ORDER BY last_at DESC, sender_hash ASC LIMIT ?`,
          JSON.stringify(q.protectingSignals),
          ws,
          accountId,
          q.category,
          q.after?.lastReceivedAt ?? null,
          q.after?.lastReceivedAt ?? null,
          q.after?.lastReceivedAt ?? null,
          q.after?.senderHash ?? null,
          Math.max(1, Math.floor(q.limit)),
        ).map((r) => {
          const g = groupRow.parse(r);
          return {
            senderHash: g.sender_hash,
            latestMessageId: g.latest_id,
            count: g.n,
            lastReceivedAt: g.last_at,
            size: g.size,
            suspicious: g.suspicious > 0,
            protecting: g.protecting > 0,
          };
        }),
      ),
    messageIdsOfSenders: async (ws, accountId, category, senderHashes, limit) =>
      guard(() =>
        all(
          `SELECT m.id AS id FROM message m
           JOIN derived d ON d.workspace_id = m.workspace_id AND d.message_id = m.id
           WHERE m.workspace_id = ? AND m.account_id = ? AND m.category = ?
             AND m.sender_hash IN (SELECT value FROM json_each(?))
           ORDER BY m.received_at DESC, m.id LIMIT ?`,
          ws,
          accountId,
          category,
          JSON.stringify(senderHashes),
          Math.max(0, Math.floor(limit)),
        ).map((r) => messageIdSchema.parse(r.id)),
      ),
  };
}
