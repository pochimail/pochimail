import { SENDER_CONFIDENCES } from "@pochimail/cleanup/policies/sender-confidence";
import type {
  SenderGroup,
  SenderGroupsQuery,
  SenderReads,
} from "@pochimail/cleanup/ports/mailbox-facts";
import { messageIdSchema } from "@pochimail/kernel/schemas";
import type { Database } from "better-sqlite3-multiple-ciphers";
import { z } from "zod";
import { NOT_HANDLED } from "../shared/handled-sql.ts";
import { guard, sqlHelpers } from "../shared/sql.ts";
import { sectionReadsOver } from "./section-reads.ts";
import {
  ACTIONABLE,
  ACTIONABLE_MAIL,
  FROM_DECIDED,
  filterSql,
  GROUP_KEY,
  KEPT,
  OPENED,
  PROTECTING,
  UNSURE,
  withCertainty,
} from "./sender-group-sql.ts";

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
  kept: z.number(),
  opened_n: z.number(),
  actionable: z.number(),
  actionable_size: z.number().nullable(),
  certainty: z.enum(SENDER_CONFIDENCES),
});

const summaryRow = z.object({
  category: z.string(),
  senders: z.number(),
  emails: z.number(),
  can_unsubscribe: z.number(),
});

const emailsRow = z.object({ emails: z.number(), size: z.number() });

const unindexedRow = z.object({ sender_hash: z.string(), latest_id: messageIdSchema });

/** Days between the first and last message, at least one week, as weeks: the divisor of the frequency. */
const WEEKS = "max(1.0, (julianday(max(m.received_at)) - julianday(min(m.received_at))) / 7.0)";
const ORDER = {
  volume: "n DESC, gkey",
  impact: "n * (n / weeks) DESC, gkey",
  recent: "last_at DESC, gkey",
  oldest: "first_at ASC, gkey",
  name: "coalesce(domain, one_sender), gkey",
} as const;

/** The stored row of one group as the port's `SenderGroup`. */
const groupOf = (r: unknown): SenderGroup => {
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
    kept: g.kept === 1,
    opened: g.opened_n,
    actionable: g.actionable,
    actionableSize: g.actionable_size,
    confidence: g.certainty,
  };
};

/** One page of one account's groups for the query: the SQL and what it binds, in order. */
function groupPageSql(
  ws: string,
  accountId: string,
  q: SenderGroupsQuery,
): { sql: string; params: unknown[] } {
  const { where, params, having } = filterSql(q.filter, {
    ws,
    accountIds: [accountId],
    category: q.category,
    protectingSignals: q.protectingSignals,
  });
  const byCompany = q.domain === undefined;
  const sql = `${withCertainty(`SELECT ${byCompany ? GROUP_KEY : "'s:' || m.sender_hash"} AS gkey, sd.domain AS domain, count(DISTINCT m.sender_hash) AS senders,
       m.id AS latest_id, count(*) AS n, min(m.received_at) AS first_at, max(m.received_at) AS last_at,
       sum(m.size) AS size, sum(m.suspicious_reason_code IS NOT NULL) AS suspicious,
       ${PROTECTING}, sum(m.has_list_unsubscribe) AS unsub, ${KEPT}, ${OPENED}, ${UNSURE}, ${ACTIONABLE},
       CASE WHEN count(DISTINCT m.sender_hash) = 1 THEN m.sender_hash END AS one_sender,
       ${WEEKS} AS weeks
     ${FROM_DECIDED}
     WHERE m.workspace_id = ? AND m.account_id = ? AND m.category = ?
       ${byCompany ? "" : "AND sd.domain = ?"} AND ${NOT_HANDLED} AND ${where}
     GROUP BY ${byCompany ? "gkey" : "m.sender_hash"}
     HAVING ${having}`)}
     ${q.confidence === undefined ? "" : "WHERE certainty = ?"}
     ORDER BY ${ORDER[q.sort]} LIMIT ? OFFSET ?`;
  return {
    sql,
    params: [
      JSON.stringify(q.protectingSignals),
      ws,
      accountId,
      q.category,
      ...(q.domain === undefined ? [] : [q.domain]),
      ...params,
      ...(q.confidence === undefined ? [] : [q.confidence]),
      Math.max(1, Math.floor(q.limit)),
      Math.max(0, Math.floor(q.offset)),
      { protecting: JSON.stringify(q.protectingSignals) },
    ],
  };
}

/**
 * The review lists' groups and summaries, aggregated in SQL: counts, dates and flags from the stored rows, never a
 * message at a time. Only mail with a decision counts, like the sidebar, and archived or trashed mail does not. The one `max()` makes SQLite hand back the
 * id of the newest message beside it.
 */
export function senderGroupsOver(db: Database): SenderReads {
  const { all, one } = sqlHelpers(db);
  return {
    ...sectionReadsOver(db),
    senderGroups: async (ws, accountId, q) =>
      guard(() => {
        const page = groupPageSql(ws, accountId, q);
        return all(page.sql, ...page.params).map(groupOf);
      }),
    emailsMatching: async (ws, accountIds, q) =>
      guard(() => {
        if (accountIds.length === 0) return { emails: 0, size: 0 };
        const { where, params, having } = filterSql(q.filter, { ws, accountIds, ...q });
        const marks = accountIds.map(() => "?").join(", ");
        const row = emailsRow.parse(
          one(
            `SELECT coalesce(sum(n), 0) AS emails, coalesce(sum(bytes), 0) AS size FROM (
               SELECT count(*) AS n, coalesce(sum(m.size), 0) AS bytes, ${GROUP_KEY} AS gkey, sum(m.has_list_unsubscribe) AS unsub, ${KEPT}
               ${FROM_DECIDED}
               WHERE m.workspace_id = ? AND m.account_id IN (${marks}) AND m.category = ? AND ${NOT_HANDLED} AND ${where}
               GROUP BY m.account_id, gkey
               HAVING ${having})`,
            ws,
            ...accountIds,
            q.category,
            ...params,
          ),
        );
        return { emails: row.emails, size: row.size };
      }),
    messageIdsOfSenders: async (ws, accountId, category, keys, limit, listed) =>
      guard(() => {
        const { where, params } = filterSql(listed?.filter, {
          ws,
          accountIds: [accountId],
          category,
          protectingSignals: listed?.protectingSignals ?? [],
        });
        return all(
          `SELECT m.id AS id ${FROM_DECIDED}
           WHERE m.workspace_id = ? AND m.account_id = ? AND m.category = ?
             AND (${GROUP_KEY} IN (SELECT value FROM json_each(?))
               OR 's:' || m.sender_hash IN (SELECT value FROM json_each(?)))
             AND ${NOT_HANDLED} AND ${where}${listed?.actionableOnly === true ? ` AND ${ACTIONABLE_MAIL}` : ""}
           ORDER BY m.received_at DESC, m.id LIMIT ?`,
          ws,
          accountId,
          category,
          JSON.stringify(keys),
          JSON.stringify(keys),
          ...params,
          Math.max(0, Math.floor(limit)),
          ...(listed?.actionableOnly === true
            ? [{ protecting: JSON.stringify(listed.protectingSignals) }]
            : []),
        ).map((r) => messageIdSchema.parse(r.id));
      }),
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
