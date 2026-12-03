import type { MailboxFacts } from "@pochimail/cleanup/ports/mailbox-facts";
import { messageIdSchema } from "@pochimail/kernel/schemas";
import type { Database } from "better-sqlite3-multiple-ciphers";
import { z } from "zod";
import { guard, sqlHelpers } from "../shared/sql.ts";
import { NOT_HANDLED } from "./handled.ts";

const groupRow = z.object({
  gkey: z.string(),
  domain: z.string().nullable(),
  senders: z.number(),
  latest_id: messageIdSchema,
  n: z.number(),
  first_at: z.string(),
  last_at: z.string(),
  size: z.number().nullable(),
  suspicious: z.number(),
  protecting: z.number(),
  unsub: z.number(),
  one_sender: z.string().nullable(),
});

const summaryRow = z.object({
  category: z.string(),
  senders: z.number(),
  emails: z.number(),
  can_unsubscribe: z.number(),
});

const unindexedRow = z.object({ sender_hash: z.string(), latest_id: messageIdSchema });

/** The group a message belongs to: its company when the domain is known, else its sender. */
const GROUP_KEY =
  "CASE WHEN sd.domain IS NULL THEN 's:' || m.sender_hash ELSE 'd:' || sd.domain END";
const FROM_DECIDED = `FROM message m
  JOIN derived d ON d.workspace_id = m.workspace_id AND d.message_id = m.id
  LEFT JOIN sender_domain sd ON sd.workspace_id = m.workspace_id AND sd.account_id = m.account_id
    AND sd.sender_hash = m.sender_hash`;

/** Days between the first and last message, at least one week, as weeks: the divisor of the frequency. */
const WEEKS = "max(1.0, (julianday(max(m.received_at)) - julianday(min(m.received_at))) / 7.0)";
const ORDER = {
  impact: `count(*) * (count(*) / ${WEEKS}) DESC, gkey`,
  recent: "last_at DESC, gkey",
  name: "coalesce(domain, one_sender), gkey",
} as const;

/**
 * The review lists' groups and summaries, aggregated in SQL: counts, dates and flags from the stored rows, never a
 * message at a time. Only mail with a decision counts, like the sidebar, and archived or trashed mail does not. The one `max()` makes SQLite hand back the
 * id of the newest message beside it.
 */
export function senderGroupsOver(
  db: Database,
): Pick<MailboxFacts, "senderGroups" | "messageIdsOfSenders" | "typeSummary" | "unindexedSenders"> {
  const { all } = sqlHelpers(db);
  return {
    senderGroups: async (ws, accountId, q) =>
      guard(() =>
        all(
          `SELECT ${q.domain === undefined ? GROUP_KEY : "'s:' || m.sender_hash"} AS gkey, sd.domain AS domain, count(DISTINCT m.sender_hash) AS senders,
             m.id AS latest_id, count(*) AS n, min(m.received_at) AS first_at, max(m.received_at) AS last_at,
             sum(m.size) AS size, sum(m.suspicious_reason_code IS NOT NULL) AS suspicious,
             sum(EXISTS (SELECT 1 FROM signal s
               WHERE s.workspace_id = m.workspace_id AND s.message_id = m.id
                 AND s.kind IN (SELECT value FROM json_each(?)))) AS protecting,
             sum(m.has_list_unsubscribe) AS unsub,
             CASE WHEN count(DISTINCT m.sender_hash) = 1 THEN m.sender_hash END AS one_sender
           ${FROM_DECIDED}
           WHERE m.workspace_id = ? AND m.account_id = ? AND m.category = ?
             ${q.domain === undefined ? "" : "AND sd.domain = ?"} AND ${NOT_HANDLED}
           GROUP BY ${q.domain === undefined ? "gkey" : "m.sender_hash"}
           ORDER BY ${ORDER[q.sort]} LIMIT ? OFFSET ?`,
          JSON.stringify(q.protectingSignals),
          ws,
          accountId,
          q.category,
          ...(q.domain === undefined ? [] : [q.domain]),
          ws,
          Math.max(1, Math.floor(q.limit)),
          Math.max(0, Math.floor(q.offset)),
        ).map((r) => {
          const g = groupRow.parse(r);
          return {
            key: g.gkey,
            domain: g.domain,
            senders: g.senders,
            latestMessageId: g.latest_id,
            count: g.n,
            firstReceivedAt: g.first_at,
            lastReceivedAt: g.last_at,
            size: g.size,
            suspicious: g.suspicious > 0,
            protecting: g.protecting > 0,
            canUnsubscribe: g.unsub > 0,
            senderHash: g.one_sender,
          };
        }),
      ),
    messageIdsOfSenders: async (ws, accountId, category, keys, limit) =>
      guard(() =>
        all(
          `SELECT m.id AS id ${FROM_DECIDED}
           WHERE m.workspace_id = ? AND m.account_id = ? AND m.category = ?
             AND (${GROUP_KEY} IN (SELECT value FROM json_each(?))
               OR 's:' || m.sender_hash IN (SELECT value FROM json_each(?)))
             AND ${NOT_HANDLED}
           ORDER BY m.received_at DESC, m.id LIMIT ?`,
          ws,
          accountId,
          category,
          JSON.stringify(keys),
          JSON.stringify(keys),
          ws,
          Math.max(0, Math.floor(limit)),
        ).map((r) => messageIdSchema.parse(r.id)),
      ),
    typeSummary: async (ws, accountId) =>
      guard(() =>
        all(
          `SELECT m.category AS category, count(DISTINCT m.sender_hash) AS senders, count(*) AS emails,
             count(DISTINCT CASE WHEN m.has_list_unsubscribe THEN m.sender_hash END) AS can_unsubscribe
           ${FROM_DECIDED}
           WHERE m.workspace_id = ? AND m.account_id = ? AND ${NOT_HANDLED}
           GROUP BY m.category`,
          ws,
          accountId,
          ws,
        ).map((r) => {
          const s = summaryRow.parse(r);
          return {
            category: s.category,
            senders: s.senders,
            emails: s.emails,
            canUnsubscribe: s.can_unsubscribe,
          };
        }),
      ),
    unindexedSenders: async (ws, accountId, limit) =>
      guard(() =>
        all(
          `SELECT m.sender_hash AS sender_hash, m.id AS latest_id, max(m.received_at) AS last_at
           ${FROM_DECIDED}
           WHERE m.workspace_id = ? AND m.account_id = ? AND sd.domain IS NULL AND m.sender_hash <> ''
           GROUP BY m.sender_hash LIMIT ?`,
          ws,
          accountId,
          Math.max(1, Math.floor(limit)),
        ).map((r) => {
          const u = unindexedRow.parse(r);
          return { senderHash: u.sender_hash, messageId: u.latest_id };
        }),
      ),
  };
}
