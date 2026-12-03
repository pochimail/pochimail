import {
  type ReviewFilter,
  ATTENTION_SIGNALS_BY_FILTER as SIGNAL,
} from "@pochimail/cleanup/policies/review-filters";
import { UNSURE_BELOW } from "@pochimail/kernel/confidence";

/** A sure signal of this kind on message `m`. */
const sure = (kind: string) =>
  `EXISTS (SELECT 1 FROM signal s WHERE s.workspace_id = m.workspace_id AND s.message_id = m.id
     AND s.kind = '${kind}' AND s.confidence >= ${UNSURE_BELOW})`;

/** Per group: some message carries a protecting signal (one bound parameter: the signal kinds as JSON). */
export const PROTECTING = `sum(EXISTS (SELECT 1 FROM signal s
  WHERE s.workspace_id = m.workspace_id AND s.message_id = m.id
    AND s.kind IN (SELECT value FROM json_each(?)))) AS protecting`;

/** Per group: it is one sender the person marked Keep. */
export const KEPT = `CASE WHEN count(DISTINCT m.sender_hash) = 1 AND m.sender_hash <> ''
    AND EXISTS (SELECT 1 FROM keep_rule k WHERE k.workspace_id = m.workspace_id
      AND k.account_id = m.account_id AND k.sender_hash = m.sender_hash)
  THEN 1 ELSE 0 END AS kept`;

/**
 * What a recommendation counted, as SQL: `where` picks the messages, `having` the groups that stay. The cleanup
 * filters look at every decided message of a group, sure or not: one protecting signal on any of them (an unsure one
 * included) keeps the whole group out (ADR 0012), a kept sender is never unsubscribed, and the group's emails are the
 * ones an action reaches.
 * Uses the aliases `protecting`, `unsub` and `kept` the group queries select.
 */
const FILTERS: Record<ReviewFilter, { where: string; having: string }> = {
  waiting: { where: `${sure(SIGNAL.waiting)} AND NOT ${sure(SIGNAL.important)}`, having: "1" },
  deadlines: { where: sure(SIGNAL.deadlines), having: "1" },
  important: { where: sure(SIGNAL.important), having: "1" },
  delete: { where: "1", having: "protecting = 0" },
  archive: { where: "1", having: "protecting = 0" },
  unsubscribe: { where: "1", having: "protecting = 0 AND unsub > 0 AND kept = 0" },
};

export const filterSql = (filter: ReviewFilter | undefined): { where: string; having: string } =>
  filter === undefined ? { where: "1", having: "1" } : FILTERS[filter];
