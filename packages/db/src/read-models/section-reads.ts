import { SENDER_CONFIDENCES } from "@pochimail/cleanup/policies/sender-confidence";
import type { ConfidenceTotals, SectionReads } from "@pochimail/cleanup/ports/section-reads";
import { messageIdSchema } from "@pochimail/kernel/schemas";
import type { Database } from "better-sqlite3-multiple-ciphers";
import { z } from "zod";
import { NOT_HANDLED } from "../shared/handled-sql.ts";
import { guard, sqlHelpers } from "../shared/sql.ts";
import {
  ACTIONABLE_MAIL,
  FROM_DECIDED,
  GROUP_KEY,
  KEPT,
  OPENED,
  PROTECTING,
  UNSURE,
  withCertainty,
} from "./sender-group-sql.ts";

const totalsRow = z.object({
  certainty: z.enum(SENDER_CONFIDENCES),
  senders: z.number(),
  emails: z.number(),
  size: z.number().nullable(),
  unsubscribable: z.number(),
});

const volumeRow = z.object({ ago: z.number().int(), n: z.number() });

const SENDER_OUT = "(m.account_id || '|s:' || m.sender_hash) IN (SELECT value FROM json_each(?))";

const groupsWithCertainty = (accounts: number, columns = "") =>
  withCertainty(`SELECT m.account_id AS account_id, ${GROUP_KEY} AS gkey, count(*) AS n, sum(m.size) AS size,
     sum(m.has_one_click_unsubscribe) AS unsub, ${KEPT}, ${PROTECTING}, ${OPENED}, ${UNSURE}${columns}
   ${FROM_DECIDED}
   WHERE m.workspace_id = ? AND m.account_id IN (${Array.from({ length: accounts }, () => "?").join(", ")})
     AND m.category = ? AND ${NOT_HANDLED}
   GROUP BY m.account_id, gkey`);

const columnOf = (key: string): { sql: string; value: string } =>
  key.startsWith("d:")
    ? { sql: "sd.domain = ?", value: key.slice(2) }
    : { sql: "sd.domain IS NULL AND m.sender_hash = ?", value: key.slice(2) };

const emptyTotals = (): ConfidenceTotals => ({
  senders: 0,
  emails: 0,
  size: null,
  unsubscribable: 0,
});

export function sectionReadsOver(db: Database): SectionReads {
  const { all } = sqlHelpers(db);
  return {
    confidenceTotals: async (ws, accountIds, q) =>
      guard(() => {
        const totals = {
          sure: emptyTotals(),
          call: emptyTotals(),
          kept: emptyTotals(),
          protected: emptyTotals(),
        };
        if (accountIds.length === 0) return totals;
        const except = JSON.stringify(q.except.map((each) => `${each.accountId}|${each.key}`));
        const out = `, sum(${SENDER_OUT}) AS out_n,
          sum(CASE WHEN ${SENDER_OUT} THEN m.size END) AS out_size,
          sum(CASE WHEN ${SENDER_OUT} THEN m.has_one_click_unsubscribe END) AS out_unsub`;
        for (const r of all(
          `SELECT certainty, sum(n > out_n) AS senders, sum(n - out_n) AS emails,
             sum(size) - coalesce(sum(out_size), 0) AS size,
             sum(unsub - coalesce(out_unsub, 0) > 0 AND kept = 0) AS unsubscribable
           FROM (${groupsWithCertainty(accountIds.length, out)})
           WHERE account_id || '|' || gkey NOT IN (SELECT value FROM json_each(?))
           GROUP BY certainty`,
          JSON.stringify(q.protectingSignals),
          except,
          except,
          except,
          ws,
          ...accountIds,
          q.category,
          except,
        )) {
          const row = totalsRow.parse(r);
          totals[row.certainty] = {
            senders: row.senders,
            emails: row.emails,
            size: row.size,
            unsubscribable: row.unsubscribable,
          };
        }
        return totals;
      }),
    messageIdsOfConfidence: async (ws, accountId, q) =>
      guard(() =>
        all(
          `SELECT m.id AS id ${FROM_DECIDED}
           WHERE m.workspace_id = ? AND m.account_id = ? AND m.category = ? AND ${NOT_HANDLED}
             AND (m.account_id, ${GROUP_KEY}) IN (
               SELECT account_id, gkey FROM (${groupsWithCertainty(1)}) WHERE certainty = ?)
             AND ${GROUP_KEY} NOT IN (SELECT value FROM json_each(?))
             AND 's:' || m.sender_hash NOT IN (SELECT value FROM json_each(?))
             AND ${ACTIONABLE_MAIL}
           ORDER BY m.received_at DESC, m.id LIMIT ?`,
          ws,
          accountId,
          q.category,
          JSON.stringify(q.protectingSignals),
          ws,
          accountId,
          q.category,
          q.confidence,
          JSON.stringify(q.except),
          JSON.stringify(q.except),
          Math.max(0, Math.floor(q.limit)),
          { protecting: JSON.stringify(q.protectingSignals) },
        ).map((r) => messageIdSchema.parse(r.id)),
      ),
    messageIdsOfAcceptedSender: async (ws, accountId, q) =>
      guard(() =>
        all(
          `SELECT m.id AS id ${FROM_DECIDED}
           WHERE m.workspace_id = ? AND m.account_id = ? AND m.sender_hash = ? AND m.sender_hash <> ''
             AND julianday(m.received_at) > julianday(?) AND ${NOT_HANDLED} AND ${ACTIONABLE_MAIL}
             AND m.category NOT IN (SELECT value FROM json_each(?))
             AND m.id NOT IN (SELECT logged.value FROM action_log a,
               json_each(a.command, '$.messageIds') logged WHERE a.workspace_id = ?)
             AND (? IS NULL OR EXISTS (SELECT 1 FROM message w WHERE w.workspace_id = m.workspace_id
               AND w.account_id = m.account_id AND w.sender_hash = m.sender_hash
               AND julianday(w.received_at) > julianday(?)))
           ORDER BY m.received_at DESC, m.id LIMIT ?`,
          ws,
          accountId,
          q.senderHash,
          q.since,
          JSON.stringify(q.exceptCategories),
          ws,
          q.onlyIfWrittenAfter ?? null,
          q.onlyIfWrittenAfter ?? null,
          Math.max(0, Math.floor(q.limit)),
          { protecting: JSON.stringify(q.protectingSignals) },
        ).map((r) => messageIdSchema.parse(r.id)),
      ),
    weeklyVolume: async (ws, accountId, q) =>
      guard(() => {
        const weeks = Math.max(1, Math.floor(q.weeks));
        const found = columnOf(q.key);
        const counts = Array.from({ length: weeks }, () => 0);
        for (const r of all(
          `SELECT CAST((julianday(?) - julianday(m.received_at)) / 7 AS INTEGER) AS ago, count(*) AS n
           ${FROM_DECIDED}
           WHERE m.workspace_id = ? AND m.account_id = ? AND m.category = ? AND ${NOT_HANDLED} AND ${found.sql}
           GROUP BY ago`,
          q.now.toISOString(),
          ws,
          accountId,
          q.category,
          found.value,
        )) {
          const row = volumeRow.parse(r);
          if (row.ago >= 0 && row.ago < weeks) counts[weeks - 1 - row.ago] = row.n;
        }
        return counts;
      }),
  };
}
