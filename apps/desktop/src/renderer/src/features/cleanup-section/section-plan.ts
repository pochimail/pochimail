import type { EmailType } from "@pochimail/classification/model/email-type";
import type { OutputOf } from "#shared/ipc/contract.ts";

/** One sender group of a section, as the worker lists it. */
export type SectionRow = OutputOf<"review.senders">["items"][number];
/** Senders, emails, bytes and unsubscribable senders per confidence. */
export type SectionTotals = OutputOf<"review.section">;

/** What can be decided for a sender: archive, unsubscribe (and archive, ADR 0013), Trash (ADR 0012) or Keep. */
export type Decision = "archive" | "unsubscribe" | "trash" | "keep";

/** The types the person cleans; Personal and Transactional are read-only lists. */
export type CleanupType = "notification" | "newsletter" | "promotion";

/** Pochi's pre-pick per section: alerts are archived, newsletters left, promotions moved to the Trash to free space. */
const SECTION_DECISION: Record<CleanupType, Decision> = {
  notification: "archive",
  newsletter: "unsubscribe",
  promotion: "trash",
};

export const isCleanupType = (type: EmailType): type is CleanupType => type in SECTION_DECISION;

/** One key per sender across accounts: a sender key is only unique inside an account. */
export const rowKey = (row: Pick<SectionRow, "accountId" | "senderKey">): string =>
  `${row.accountId}|${row.senderKey}`;

/**
 * The person's changes to Pochi's picks. While `sure` holds, every sure sender is picked with the section's decision unless it is `out`;
 * `decided` holds a sender with any other decision, sure or not. Nothing else is stored: the rest follows from the totals.
 */
export interface SectionPlan {
  readonly sure: boolean;
  readonly out: ReadonlyMap<string, SectionRow>;
  readonly decided: ReadonlyMap<string, { readonly row: SectionRow; readonly decision: Decision }>;
  /**
   * The senders on a loaded list, set by `reconcile`; unset, every sender counts. Lists are paged, so a sender not
   * loaded is not gone: it is still left out of the bulk, but neither counted nor acted on one by one.
   */
  readonly loaded?: ReadonlySet<string>;
}

const isLoaded = (plan: SectionPlan, key: string): boolean =>
  plan.loaded === undefined || plan.loaded.has(key);

export const EMPTY_PLAN: SectionPlan = { sure: true, out: new Map(), decided: new Map() };

/** A sender with no unsubscribe link, or one the person keeps, is archived instead (ADR 0013). */
const possible = (row: SectionRow, decision: Decision): Decision =>
  decision === "unsubscribe" && (!row.canUnsubscribe || row.kept) ? "archive" : decision;

/** What the plan does with this sender, or null when it leaves it alone. */
export function decisionOf(plan: SectionPlan, row: SectionRow, type: CleanupType): Decision | null {
  const own = plan.decided.get(rowKey(row));
  if (own !== undefined) return own.decision;
  if (!plan.sure || row.confidence !== "sure" || plan.out.has(rowKey(row))) return null;
  return possible(row, SECTION_DECISION[type]);
}

/** The plan with this sender's decision set, or cleared with null. */
export function decide(
  plan: SectionPlan,
  row: SectionRow,
  decision: Decision | null,
  type: CleanupType,
): SectionPlan {
  const key = rowKey(row);
  const out = new Map(plan.out);
  const decided = new Map(plan.decided);
  out.delete(key);
  decided.delete(key);
  const bulk = plan.sure && row.confidence === "sure";
  if (decision === null) {
    if (bulk) out.set(key, row);
  } else if (!bulk || possible(row, decision) !== possible(row, SECTION_DECISION[type])) {
    decided.set(key, { row, decision: possible(row, decision) });
  }
  return { sure: plan.sure, out, decided };
}

/** The plan without this sender: it left the section (moved to another type), so nothing may count or act on it. */
export const forget = (plan: SectionPlan, key: string): SectionPlan => ({
  sure: plan.sure,
  out: new Map([...plan.out].filter(([each]) => each !== key)),
  decided: new Map([...plan.decided].filter(([each]) => each !== key)),
});

/**
 * The plan against the senders as loaded now: what every reader of the plan (rows, bar, confirmation, run) sees. A
 * decision holds only for what the person saw: a sender that has turned protected since loses its decision, since
 * picking a protected sender needs its own confirm line (ADR 0012), and an unsubscribe is checked again against
 * today's link and Keep (ADR 0013). Figures are today's. A changed sender on no loaded list keeps its entry, so the
 * bulk still leaves it out; it only stops being counted.
 */
export function reconcile(plan: SectionPlan, rows: readonly SectionRow[]): SectionPlan {
  const fresh = new Map(rows.map((row) => [rowKey(row), row]));
  const out = [...plan.out].map(([key, seen]): [string, SectionRow] => [
    key,
    fresh.get(key) ?? seen,
  ]);
  const decided = [...plan.decided].flatMap(([key, each]) => {
    const row = fresh.get(key);
    if (row === undefined) return [[key, each] as const];
    if (row.confidence === "protected" && each.row.confidence !== "protected") return [];
    return [[key, { row, decision: possible(row, each.decision) }] as const];
  });
  return {
    sure: plan.sure,
    out: new Map(out),
    decided: new Map(decided),
    loaded: new Set(fresh.keys()),
  };
}

/** Picks every sure sender again, or none of them; senders decided by hand keep their decision. */
export const pickSure = (plan: SectionPlan, sure: boolean): SectionPlan => ({
  sure,
  out: new Map(),
  decided: new Map([...plan.decided].filter(([, d]) => d.row.confidence !== "sure" || !sure)),
});

/** Picks the sender with the section's decision, or takes it out. */
export const toggle = (plan: SectionPlan, row: SectionRow, type: CleanupType): SectionPlan =>
  decide(plan, row, decisionOf(plan, row, type) === null ? SECTION_DECISION[type] : null, type);

/** What an action on this sender moves: all its mail once the person picked a protected sender, else only what it reaches without asking. */
const reachOf = (row: SectionRow): { emails: number; bytes: number | null } =>
  row.confidence === "protected"
    ? { emails: row.emails, bytes: row.sizeBytes }
    : { emails: row.actionableEmails, bytes: row.actionableBytes };

interface Line {
  readonly senders: number;
  readonly emails: number;
  readonly bytes: number;
}
const NONE: Line = { senders: 0, emails: 0, bytes: 0 };
const add = (line: Line, senders: number, emails: number, bytes: number | null): Line => ({
  senders: line.senders + senders,
  emails: line.emails + emails,
  bytes: line.bytes + (bytes ?? 0),
});

/** What the plan does, per decision; an unsubscribed sender's mail is counted in `archive` too. */
export interface PlanSummary {
  readonly archive: Line;
  readonly trash: Line;
  readonly unsubscribe: Line;
  readonly keep: Line;
  /** Senders the plan touches. */
  readonly senders: number;
}

/** The sure senders the bulk call leaves out: taken out, or decided otherwise. None while no sure sender is picked. */
const changedOf = (plan: SectionPlan): SectionRow[] =>
  plan.sure ? [...plan.out.values(), ...[...plan.decided.values()].map((d) => d.row)] : [];

/** The changed senders the sure totals still hold: loaded and sure today. */
const changedSureOf = (plan: SectionPlan): SectionRow[] =>
  changedOf(plan).filter((row) => row.confidence === "sure" && isLoaded(plan, rowKey(row)));

/** The section's decision on every sure sender the person did not change. */
function bulkOf(plan: SectionPlan, totals: SectionTotals) {
  if (!plan.sure) return { senders: 0, emails: 0, bytes: 0, unsubscribable: 0 };
  const changed = changedSureOf(plan);
  return {
    senders: totals.sure.senders - changed.length,
    emails: totals.sure.emails - changed.reduce((sum, row) => sum + row.emails, 0),
    bytes:
      (totals.sure.sizeBytes ?? 0) - changed.reduce((sum, row) => sum + (row.sizeBytes ?? 0), 0),
    unsubscribable:
      totals.sure.unsubscribable - changed.filter((row) => row.canUnsubscribe && !row.kept).length,
  };
}

/** The decisions of loaded senders: the ones counted and acted on one by one. */
const loadedDecisions = (plan: SectionPlan) =>
  [...plan.decided].filter(([key]) => isLoaded(plan, key)).map(([, each]) => each);

/** The plan's figures, from the section totals and the senders the person changed: what the bar and its confirmation say. */
export function summarize(
  plan: SectionPlan,
  totals: SectionTotals,
  type: CleanupType,
): PlanSummary {
  const lines: Record<Decision, Line> = {
    archive: NONE,
    trash: NONE,
    unsubscribe: NONE,
    keep: NONE,
  };
  const bulk = bulkOf(plan, totals);
  const decision = SECTION_DECISION[type];
  if (decision === "unsubscribe") {
    lines.unsubscribe = add(NONE, bulk.unsubscribable, 0, null);
    lines.archive = add(NONE, bulk.senders - bulk.unsubscribable, bulk.emails, bulk.bytes);
  } else lines[decision] = add(NONE, bulk.senders, bulk.emails, bulk.bytes);
  for (const { row, decision: own } of loadedDecisions(plan)) {
    const { emails, bytes } = reachOf(row);
    if (own === "unsubscribe") {
      lines.unsubscribe = add(lines.unsubscribe, 1, 0, null);
      lines.archive = add(lines.archive, 0, emails, bytes);
    } else if (own === "keep") lines.keep = add(lines.keep, 1, 0, null);
    else lines[own] = add(lines[own], 1, emails, bytes);
  }
  return { ...lines, senders: bulk.senders + loadedDecisions(plan).length };
}

/**
 * The calls a plan makes: the section's decision on every sure sender but `except` (per account), then each loaded
 * sender decided one by one. `except` holds every sender the person changed, loaded or not, whatever its confidence:
 * leaving one out is always safe, and a changed sender is never moved by the bulk.
 */
export function stepsOf(plan: SectionPlan, type: CleanupType) {
  const except = new Map<string, string[]>();
  for (const row of changedOf(plan))
    except.set(row.accountId, [...(except.get(row.accountId) ?? []), row.senderKey]);
  return {
    bulk: plan.sure ? SECTION_DECISION[type] : null,
    except,
    single: loadedDecisions(plan),
  };
}

/** Share of a section's emails the map's long tail may hold before the section opens as a list: a flat mailbox reads better as rows. */
const LIST_WHEN_TAIL_OVER = 0.2;

/** A section opens in List when the senders the map draws hold too little of its mail. */
export const opensInList = (mapEmails: number, totalEmails: number): boolean =>
  totalEmails > 0 && (totalEmails - mapEmails) / totalEmails > LIST_WHEN_TAIL_OVER;
