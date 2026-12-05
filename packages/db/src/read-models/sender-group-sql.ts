import {
  type ReviewFilter,
  ATTENTION_SIGNALS_BY_FILTER as SIGNAL,
} from "@pochimail/cleanup/policies/review-filters";
import { UNSURE_BELOW } from "@pochimail/kernel/confidence";
import { NOT_HANDLED } from "../shared/handled-sql.ts";

/** The group a message belongs to: its company when the domain is known, else its sender. */
export const GROUP_KEY =
  "CASE WHEN sd.domain IS NULL THEN 's:' || m.sender_hash ELSE 'd:' || sd.domain END";
export const FROM_DECIDED = `FROM message m
  JOIN derived d ON d.workspace_id = m.workspace_id AND d.message_id = m.id
  LEFT JOIN sender_domain sd ON sd.workspace_id = m.workspace_id AND sd.account_id = m.account_id
    AND sd.sender_hash = m.sender_hash`;

/** A sure signal of this kind on message `m`. */
export const sure = (kind: string) =>
  `EXISTS (SELECT 1 FROM signal s WHERE s.workspace_id = m.workspace_id AND s.message_id = m.id
     AND s.kind = '${kind}' AND s.confidence >= ${UNSURE_BELOW})`;

/** Per group: some message carries a protecting signal (one bound parameter: the signal kinds as JSON). */
export const PROTECTING = `sum(EXISTS (SELECT 1 FROM signal s
  WHERE s.workspace_id = m.workspace_id AND s.message_id = m.id
    AND s.kind IN (SELECT value FROM json_each(?)))) AS protecting`;

/** Message `m`'s sender is one the person marked Keep (ADR 0013). */
const KEPT_SENDER = `(m.sender_hash <> '' AND EXISTS (SELECT 1 FROM keep_rule k WHERE k.workspace_id = m.workspace_id
  AND k.account_id = m.account_id AND k.sender_hash = m.sender_hash))`;

/** Per group: some sender of it is marked Keep, so the whole group is never pre-picked. */
export const KEPT = `max(${KEPT_SENDER}) AS kept`;

/** Per group: how many emails the person opened, and how many Pochi is unsure of. */
export const OPENED = "sum(m.opened) AS opened_n";
export const UNSURE = `sum(d.confidence < ${UNSURE_BELOW}) AS unsure`;

/**
 * The groups of `groups` with the SQL of `confidenceOf` (cleanup policy) as `certainty`: `groups` is a group query
 * that selects `protecting`, `kept`, `unsure` and `opened_n` (`confidence` is a column of `d`, hence the alias).
 */
export const withCertainty = (groups: string) =>
  `SELECT g.*, CASE WHEN g.protecting > 0 THEN 'protected' WHEN g.kept = 1 THEN 'kept'
     WHEN g.unsure = 0 AND g.opened_n = 0 THEN 'sure' ELSE 'call' END AS certainty
   FROM (${groups}) g`;

const CONFIDENT = `d.confidence >= ${UNSURE_BELOW}`;

/**
 * Message `m` is sure of its type, its sender is not kept, and it carries no protecting signal (named parameter
 * `@protecting`: the kinds as JSON).
 */
export const ACTIONABLE_MAIL = `${CONFIDENT} AND NOT ${KEPT_SENDER} AND NOT EXISTS (SELECT 1 FROM signal s
  WHERE s.workspace_id = m.workspace_id AND s.message_id = m.id
    AND s.kind IN (SELECT value FROM json_each(@protecting)))`;

/** Per group: the emails an action reaches without asking, and their known size. */
export const ACTIONABLE = `sum(${ACTIONABLE_MAIL}) AS actionable,
  sum(CASE WHEN ${ACTIONABLE_MAIL} THEN m.size END) AS actionable_size`;

export interface FilterScope {
  readonly ws: string;
  readonly accountIds: readonly string[];
  readonly category: string;
  readonly protectingSignals: readonly string[];
}

/**
 * The groups with a protecting signal on any decided, not archived or trashed message, sure or not (ADR 0012): the
 * cleanup filters leave them out whole. Binds the workspace, the accounts, the type and the signal kinds.
 */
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

/** What each attention filter picks: the one rule behind a review list and the Overview figure that counts it. */
export const ATTENTION = {
  waiting: `${sure(SIGNAL.waiting)} AND NOT ${sure(SIGNAL.important)}`,
  deadlines: sure(SIGNAL.deadlines),
  important: sure(SIGNAL.important),
} as const;

const attention = (where: string) => ({ where, params: [], having: "1" });

/**
 * What a recommendation lists, as SQL: `where` picks the messages, `params` binds what it needs, `having` the groups
 * that stay. The cleanup filters keep only sure decisions and leave out any group holding a protecting signal, so
 * the emails a row shows are the emails an action reaches and an unsure email is never offered. Uses the aliases
 * `unsub` and `kept` the group queries select.
 */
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
