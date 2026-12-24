import { ATTENTION_SIGNALS_BY_FILTER as SIGNAL } from "@pochimail/cleanup/policies/review-filters";
import type { MailboxFacts } from "@pochimail/cleanup/ports/mailbox-facts";
import { UNSURE_BELOW } from "@pochimail/kernel/confidence";
import type { Database } from "better-sqlite3-multiple-ciphers";
import { z } from "zod";
import { NOT_HANDLED } from "../shared/handled-sql.ts";
import { guard, sqlHelpers } from "../shared/sql.ts";
import { ATTENTION, FROM_DECIDED, GROUP_KEY, sure } from "./sender-group-sql.ts";

const kindRow = z.object({ kind: z.string(), n: z.number() });
const totalsRow = z.object({
  waiting: z.number(),
  deadlines: z.number(),
  important: z.number(),
  toReview: z.number(),
  oldest: z.string().nullable(),
});

const ATTENTION_KINDS = JSON.stringify(Object.values(SIGNAL));

export function attentionOver(db: Database): Pick<MailboxFacts, "attention"> {
  const { all, one } = sqlHelpers(db);
  return {
    attention: async (ws, accountIds) =>
      guard(() => {
        if (accountIds.length === 0)
          return {
            signals: {},
            waiting: 0,
            deadlines: 0,
            important: 0,
            toReview: 0,
            oldestWaitingAt: null,
          };
        const marks = accountIds.map(() => "?").join(", ");
        const scope = `m.workspace_id = ? AND m.account_id IN (${marks}) AND ${NOT_HANDLED}`;
        const signals: Record<string, number> = {};
        for (const r of all(
          `SELECT s.kind AS kind, count(*) AS n
           FROM signal s
             JOIN message m ON m.workspace_id = s.workspace_id AND m.id = s.message_id
             JOIN derived d ON d.workspace_id = m.workspace_id AND d.message_id = m.id
           WHERE s.confidence >= ${UNSURE_BELOW} AND ${scope}
           GROUP BY s.kind`,
          ws,
          ...accountIds,
        )) {
          const row = kindRow.parse(r);
          signals[row.kind] = row.n;
        }
        const senders = (matches: string) =>
          `count(DISTINCT CASE WHEN ${matches} THEN m.account_id || '|' || ${GROUP_KEY} END)`;
        const totals = totalsRow.parse(
          one(
            `SELECT ${senders(ATTENTION.waiting)} AS waiting,
               ${senders(ATTENTION.deadlines)} AS deadlines,
               ${senders(ATTENTION.important)} AS important, count(*) AS toReview,
               min(CASE WHEN ${sure(SIGNAL.waiting)} THEN m.received_at END) AS oldest
             ${FROM_DECIDED}
             WHERE ${scope}
               AND m.id IN (SELECT s.message_id FROM signal s WHERE s.workspace_id = ?
                 AND s.kind IN (SELECT value FROM json_each(?)) AND s.confidence >= ${UNSURE_BELOW})`,
            ws,
            ...accountIds,
            ws,
            ATTENTION_KINDS,
          ),
        );
        return {
          signals,
          waiting: totals.waiting,
          deadlines: totals.deadlines,
          important: totals.important,
          toReview: totals.toReview,
          oldestWaitingAt: totals.oldest,
        };
      }),
  };
}
