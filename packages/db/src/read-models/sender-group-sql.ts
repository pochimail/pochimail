import { RULES_BULK_REASON } from "@pochimail/classification/rules/rule-engine";
import {
  type ReviewFilter,
  ATTENTION_SIGNALS_BY_FILTER as SIGNAL,
} from "@pochimail/cleanup/policies/review-filters";
import { UNSURE_BELOW } from "@pochimail/kernel/confidence";
import { FREE_MAIL_HOSTS } from "@pochimail/kernel/free-mail";
import { MISREAD_HEALED } from "@pochimail/mailbox/ports/cursor-repository";
import { NOT_HANDLED } from "../shared/handled-sql.ts";
import { NOT_OWN_CLEANABLE } from "../shared/own-mail-sql.ts";
import { reasonCode } from "../shared/reason-code.ts";

const FREE_MAIL = [...FREE_MAIL_HOSTS].map((host) => `'${host}'`).join(", ");
export const GROUP_KEY = `CASE WHEN sd.domain IS NULL OR sd.domain IN (${FREE_MAIL})
  THEN 's:' || m.sender_hash ELSE 'd:' || sd.domain END`;
export const FROM_DECIDED = `FROM message m
  JOIN derived d ON d.workspace_id = m.workspace_id AND d.message_id = m.id AND ${NOT_OWN_CLEANABLE}
  LEFT JOIN sender_domain sd ON sd.workspace_id = m.workspace_id AND sd.account_id = m.account_id
    AND sd.sender_hash = m.sender_hash`;

export const sure = (kind: string) =>
  `EXISTS (SELECT 1 FROM signal s WHERE s.workspace_id = m.workspace_id AND s.message_id = m.id
     AND s.kind = '${kind}' AND s.confidence >= ${UNSURE_BELOW})`;

export const PROTECTING = `sum(EXISTS (SELECT 1 FROM signal s
  WHERE s.workspace_id = m.workspace_id AND s.message_id = m.id
    AND s.kind IN (SELECT value FROM json_each(?)))) AS protecting`;

const KEPT_SENDER = `(m.sender_hash <> '' AND EXISTS (SELECT 1 FROM keep_rule k WHERE k.workspace_id = m.workspace_id
  AND k.account_id = m.account_id AND k.sender_hash = m.sender_hash))`;

export const KEPT = `max(${KEPT_SENDER}) AS kept`;

export const LEFT_SENDER = `(m.workspace_id, m.account_id, m.sender_hash) IN (
  SELECT u.workspace_id, u.account_id, u.sender_hash
  FROM action_log a, json_each(a.command, '$.messageIds') logged
    JOIN message u ON u.workspace_id = a.workspace_id AND u.id = logged.value
  WHERE a.command_kind = 'unsubscribe' AND a.outcome = 'applied' AND u.sender_hash <> '')`;
export const CAN_UNSUBSCRIBE = `(coalesce(m.has_one_click_unsubscribe, 0) AND NOT ${LEFT_SENDER})`;

export const OPENED = "sum(m.opened) AS opened_n";
// Until an account is healed, a bulk-header type may have been decided without the real sender.
const MAY_BE_MISREAD = `d.reason_code = '${reasonCode(RULES_BULK_REASON)}' AND NOT EXISTS (SELECT 1 FROM cursor c
  WHERE c.workspace_id = m.workspace_id AND c.account_id = m.account_id
    AND c.scope = '${MISREAD_HEALED.scope}' AND c.token = '${MISREAD_HEALED.token}')`;
const CONFIDENT = `(d.confidence >= ${UNSURE_BELOW} AND NOT (${MAY_BE_MISREAD}))`;
export const UNSURE = `sum(NOT ${CONFIDENT}) AS unsure`;

export const withCertainty = (groups: string) =>
  `SELECT g.*, CASE WHEN g.protecting > 0 THEN 'protected' WHEN g.kept = 1 THEN 'kept'
     WHEN g.unsure = 0 AND g.opened_n = 0 THEN 'sure' ELSE 'call' END AS certainty
   FROM (${groups}) g`;

export const ACTIONABLE_MAIL = `${CONFIDENT} AND NOT ${KEPT_SENDER} AND NOT EXISTS (SELECT 1 FROM signal s
  WHERE s.workspace_id = m.workspace_id AND s.message_id = m.id
    AND s.kind IN (SELECT value FROM json_each(@protecting)))`;

/** Still in the provider's inbox, so there is something to archive. */
export const IN_INBOX = "m.out_of_inbox IS NOT 1";

// CASE stops at the cheap inbox test, so mail outside it is not judged again.
export const ARCHIVABLE = `sum(${IN_INBOX}) AS inbox_n,
  sum(CASE WHEN ${IN_INBOX} THEN m.size END) AS inbox_size,
  sum(CASE WHEN ${IN_INBOX} THEN (${ACTIONABLE_MAIL}) ELSE 0 END) AS inbox_actionable,
  sum(CASE WHEN ${IN_INBOX} THEN CASE WHEN ${ACTIONABLE_MAIL} THEN m.size END END) AS inbox_actionable_size`;

export const ACTIONABLE = `sum(${ACTIONABLE_MAIL}) AS actionable,
  sum(CASE WHEN ${ACTIONABLE_MAIL} THEN m.size END) AS actionable_size`;

export interface FilterScope {
  readonly ws: string;
  readonly accountIds: readonly string[];
  readonly category: string;
  readonly protectingSignals: readonly string[];
}

const protectedGroups = (accountIds: readonly string[]) =>
  `SELECT m.account_id, ${GROUP_KEY} ${FROM_DECIDED}
   WHERE m.workspace_id = ? AND m.account_id IN (${accountIds.map(() => "?").join(", ")})
     AND m.category = ? AND ${NOT_HANDLED}
     AND EXISTS (SELECT 1 FROM signal s WHERE s.workspace_id = m.workspace_id AND s.message_id = m.id
       AND s.kind IN (SELECT value FROM json_each(?)))`;

const cleanup = (having: string, scope: FilterScope) => ({
  where: `${CONFIDENT} AND (m.account_id, ${GROUP_KEY}) NOT IN (${protectedGroups(scope.accountIds)})`,
  params: [scope.ws, ...scope.accountIds, scope.category, JSON.stringify(scope.protectingSignals)],
  having,
});

export const ATTENTION = {
  waiting: `${sure(SIGNAL.waiting)} AND NOT ${sure(SIGNAL.important)}`,
  deadlines: sure(SIGNAL.deadlines),
  important: sure(SIGNAL.important),
} as const;

const attention = (where: string) => ({ where, params: [], having: "1" });

export function filterSql(
  filter: ReviewFilter | undefined,
  scope: FilterScope,
): { where: string; params: unknown[]; having: string } {
  switch (filter) {
    case undefined:
      return attention("1");
    case "waiting":
      return attention(ATTENTION.waiting);
    case "deadlines":
      return attention(ATTENTION.deadlines);
    case "important":
      return attention(ATTENTION.important);
    case "delete":
    case "archive":
      return cleanup("1", scope);
    case "unsubscribe":
      return cleanup("unsub > 0 AND kept = 0", scope);
  }
}
