import { SENDER_CONFIDENCES } from "@pochimail/cleanup/policies/sender-confidence";
import type { ConfidenceTotals, SectionReads } from "@pochimail/cleanup/ports/section-reads";
import { accountIdSchema, messageIdSchema } from "@pochimail/kernel/schemas";
import type { Database } from "better-sqlite3-multiple-ciphers";
import { z } from "zod";
import { NOT_HANDLED } from "../shared/handled-sql.ts";
import { NOT_OWN } from "../shared/own-mail-sql.ts";
import { guard, sqlHelpers } from "../shared/sql.ts";
import {
  ACTIONABLE_MAIL,
  CAN_UNSUBSCRIBE,
  FROM_DECIDED,
  GROUP_KEY,
  IN_INBOX,
  KEPT,
  LEFT_SENDER,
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
  inbox_senders: z.number(),
  inbox_emails: z.number(),
  inbox_size: z.number().nullable(),
});

const volumeRow = z.object({ ago: z.number().int(), n: z.number() });

const askableRow = z.object({
  account_id: accountIdSchema,
  sender_hash: z.string(),
  domain: z.string(),
  emails: z.number(),
  newest_id: messageIdSchema,
  one_click: z.number().nullable(),
});

const askableSql = (accounts: number) => `WITH mail AS (
    SELECT m.account_id, m.sender_hash, sd.domain, m.id, m.received_at, m.opened,
      m.has_one_click_unsubscribe AS one_click, m.category,
      EXISTS (SELECT 1 FROM signal s WHERE s.workspace_id = m.workspace_id AND s.message_id = m.id
        AND s.kind IN (SELECT value FROM json_each(@protecting))) AS guarded,
      coalesce(${NOT_HANDLED} AND ${IN_INBOX} AND ${ACTIONABLE_MAIL} AND m.id NOT IN (SELECT logged.value
        FROM action_log a, json_each(a.command, '$.messageIds') logged
        WHERE a.workspace_id = ? AND (a.command_kind <> 'unsubscribe' OR a.outcome = 'applied')) AND NOT ${LEFT_SENDER}, 0) AS open
    FROM message m
      JOIN sender_domain sd ON sd.workspace_id = m.workspace_id AND sd.account_id = m.account_id
        AND sd.sender_hash = m.sender_hash
      LEFT JOIN derived d ON d.workspace_id = m.workspace_id AND d.message_id = m.id
    WHERE m.workspace_id = ? AND m.account_id IN (${Array.from({ length: accounts }, () => "?").join(", ")})
      AND m.sender_hash <> '' AND (? IS NULL OR m.sender_hash = ?) AND ${NOT_OWN}),
  asked AS (
    SELECT account_id, sender_hash, domain, sum(open) AS emails FROM mail
    WHERE (account_id || ' ' || sender_hash) NOT IN (SELECT value FROM json_each(?))
    GROUP BY account_id, sender_hash
    HAVING sum(opened) = 0 AND sum(guarded) = 0
      AND sum(coalesce(category IN (SELECT value FROM json_each(?)), 0) = 0) = 0
      AND sum(open) >= ? AND max(julianday(received_at)) > julianday(?))
  SELECT a.account_id, a.sender_hash, a.domain, a.emails, mail.id AS newest_id, mail.one_click
  FROM asked a JOIN mail ON mail.account_id = a.account_id AND mail.sender_hash = a.sender_hash
    AND mail.open
  WHERE NOT EXISTS (SELECT 1 FROM sender_stats ss WHERE ss.workspace_id = ?
    AND ss.account_id = a.account_id AND ss.sender_hash = a.sender_hash
    AND ss.replied_count > 0)
  ORDER BY a.emails DESC, a.account_id, a.sender_hash, mail.received_at DESC, mail.id LIMIT 1`;

const senderMailRow = z.object({
  account_id: accountIdSchema,
  sender_hash: z.string(),
  domain: z.string(),
  first_after: z.string().nullable(),
});

const SENDER_MAIL = `SELECT sd.account_id, sd.sender_hash, sd.domain,
    (SELECT m.received_at FROM message m WHERE m.workspace_id = sd.workspace_id
      AND m.account_id = sd.account_id AND m.sender_hash = sd.sender_hash
      AND julianday(m.received_at) > julianday(json_extract(asked.value, '$.after'))
      ORDER BY julianday(m.received_at) LIMIT 1) AS first_after
  FROM json_each(?) asked
    JOIN sender_domain sd ON sd.workspace_id = ?
      AND sd.account_id = json_extract(asked.value, '$.accountId')
      AND sd.sender_hash = json_extract(asked.value, '$.senderHash')`;

const SENDER_OUT = "(m.account_id || '|s:' || m.sender_hash) IN (SELECT value FROM json_each(?))";

const groupsWithCertainty = (accounts: number, columns = "") =>
  withCertainty(`SELECT m.account_id AS account_id, ${GROUP_KEY} AS gkey, count(*) AS n, sum(m.size) AS size,
     sum(${CAN_UNSUBSCRIBE}) AS unsub, sum(${IN_INBOX}) AS inbox_n,
     sum(CASE WHEN ${IN_INBOX} THEN m.size END) AS inbox_size, ${KEPT}, ${PROTECTING}, ${OPENED}, ${UNSURE}${columns}
   ${FROM_DECIDED}
   WHERE m.workspace_id = ? AND m.account_id IN (${Array.from({ length: accounts }, () => "?").join(", ")})
     AND m.category = ? AND ${NOT_HANDLED}
   GROUP BY m.account_id, gkey`);

const emptyTotals = (): ConfidenceTotals => ({
  senders: 0,
  emails: 0,
  size: null,
  unsubscribable: 0,
  archivable: { senders: 0, emails: 0, size: null },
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
          sum(CASE WHEN ${SENDER_OUT} THEN ${CAN_UNSUBSCRIBE} END) AS out_unsub,
          sum(${SENDER_OUT} AND ${IN_INBOX}) AS out_inbox_n,
          sum(CASE WHEN ${SENDER_OUT} AND ${IN_INBOX} THEN m.size END) AS out_inbox_size`;
        for (const r of all(
          `SELECT certainty, sum(n > out_n) AS senders, sum(n - out_n) AS emails,
             sum(size) - coalesce(sum(out_size), 0) AS size,
             sum(unsub - coalesce(out_unsub, 0) > 0 AND kept = 0) AS unsubscribable,
             sum(inbox_n > out_inbox_n) AS inbox_senders, sum(inbox_n - out_inbox_n) AS inbox_emails,
             sum(inbox_size) - coalesce(sum(out_inbox_size), 0) AS inbox_size
           FROM (${groupsWithCertainty(accountIds.length, out)})
           WHERE account_id || '|' || gkey NOT IN (SELECT value FROM json_each(?))
           GROUP BY certainty`,
          JSON.stringify(q.protectingSignals),
          except,
          except,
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
            archivable: {
              senders: row.inbox_senders,
              emails: row.inbox_emails,
              size: row.inbox_size,
            },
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
             AND ${ACTIONABLE_MAIL}${q.inboxOnly === true ? ` AND ${IN_INBOX}` : ""}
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
             AND julianday(m.received_at) > julianday(?) AND ${NOT_HANDLED} AND ${IN_INBOX} AND ${ACTIONABLE_MAIL} AND ${NOT_OWN}
             AND m.category NOT IN (SELECT value FROM json_each(?))
             AND m.id NOT IN (SELECT logged.value FROM action_log a,
               json_each(a.command, '$.messageIds') logged
               WHERE a.workspace_id = ? AND (a.command_kind <> 'unsubscribe' OR a.outcome = 'applied'))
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
    askableSender: async (ws, accountIds, q) =>
      guard(() => {
        if (accountIds.length === 0) return undefined;
        const [found] = all(
          askableSql(accountIds.length),
          ws,
          ws,
          ...accountIds,
          q.only ?? null,
          q.only ?? null,
          JSON.stringify(q.except.map((each) => `${each.accountId} ${each.senderHash}`)),
          JSON.stringify(q.categories),
          q.min,
          q.newestAfter,
          ws,
          { protecting: JSON.stringify(q.protectingSignals) },
        );
        if (found === undefined) return undefined;
        const row = askableRow.parse(found);
        return {
          accountId: row.account_id,
          senderHash: row.sender_hash,
          domain: row.domain,
          emails: row.emails,
          newestMessageId: row.newest_id,
          canUnsubscribe: row.one_click === 1,
        };
      }),
    senderMail: async (ws, senders) =>
      guard(() =>
        all(SENDER_MAIL, JSON.stringify(senders), ws).map((r) => {
          const row = senderMailRow.parse(r);
          return {
            accountId: row.account_id,
            senderHash: row.sender_hash,
            domain: row.domain,
            ...(row.first_after === null ? {} : { firstAfter: row.first_after }),
          };
        }),
      ),
    weeklyVolume: async (ws, accountId, q) =>
      guard(() => {
        const weeks = Math.max(1, Math.floor(q.weeks));
        const counts = Array.from({ length: weeks }, () => 0);
        for (const r of all(
          `SELECT CAST((julianday(?) - julianday(m.received_at)) / 7 AS INTEGER) AS ago, count(*) AS n
           ${FROM_DECIDED}
           WHERE m.workspace_id = ? AND m.account_id = ? AND m.category = ? AND ${NOT_HANDLED} AND ${GROUP_KEY} = ?
           GROUP BY ago`,
          q.now.toISOString(),
          ws,
          accountId,
          q.category,
          q.key,
        )) {
          const row = volumeRow.parse(r);
          if (row.ago >= 0 && row.ago < weeks) counts[weeks - 1 - row.ago] = row.n;
        }
        return counts;
      }),
  };
}
