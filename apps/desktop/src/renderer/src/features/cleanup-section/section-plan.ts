import { type CleanupType, type Decision, SECTION_DECISION } from "#renderer/lib/cleanup-types.ts";
import { rowKey, type SectionRow } from "#renderer/lib/plan-runner.ts";
import type { OutputOf } from "#shared/ipc/contract.ts";

export type SectionTotals = OutputOf<"review.section">;

export type { CleanupType, Decision, SectionRow };
export { rowKey };

export interface SectionPlan {
  readonly sure: boolean;
  readonly out: ReadonlyMap<string, SectionRow>;
  readonly decided: ReadonlyMap<string, { readonly row: SectionRow; readonly decision: Decision }>;
}

export const EMPTY_PLAN: SectionPlan = {
  sure: true,
  out: new Map(),
  decided: new Map(),
};

/** The decision this row can carry, or null when nothing of it is left to archive. */
export const possible = (row: SectionRow, decision: Decision): Decision | null => {
  if (decision === "unsubscribe" && row.canUnsubscribe && !row.kept) return decision;
  if (decision === "unsubscribe" || decision === "archive")
    return row.archivableEmails > 0 ? "archive" : null;
  return decision;
};

const without = <V>(map: ReadonlyMap<string, V>, keys: (key: string) => boolean) =>
  new Map([...map].filter(([key]) => !keys(key)));

export const actsOf = (row: SectionRow, type: CleanupType): Decision[] => {
  const archive = possible(row, "archive") ?? "trash";
  return [...new Set([possible(row, SECTION_DECISION[type]) ?? archive, archive, "keep" as const])];
};

export function decisionOf(plan: SectionPlan, row: SectionRow, type: CleanupType): Decision | null {
  const key = rowKey(row);
  const own = plan.decided.get(key);
  if (own !== undefined) return own.decision;
  if (!plan.sure || row.confidence !== "sure" || plan.out.has(key)) return null;
  return possible(row, SECTION_DECISION[type]);
}

export function decide(
  plan: SectionPlan,
  row: SectionRow,
  decision: Decision | null,
  type: CleanupType,
): SectionPlan {
  const own = decision === null ? null : possible(row, decision);
  if (decision !== null && own === null) return plan;
  const key = rowKey(row);
  const out = without(plan.out, (each) => each === key);
  const decided = without(plan.decided, (each) => each === key);
  const bulk = plan.sure && row.confidence === "sure";
  if (own === null) {
    if (bulk) out.set(key, row);
  } else if (!bulk || own !== possible(row, SECTION_DECISION[type])) {
    decided.set(key, { row, decision: own });
  }
  return { sure: plan.sure, out, decided };
}

export const forget = (plan: SectionPlan, key: string): SectionPlan => ({
  sure: plan.sure,
  out: without(plan.out, (each) => each === key),
  decided: without(plan.decided, (each) => each === key),
});

export function reconcile(plan: SectionPlan, rows: readonly SectionRow[]): SectionPlan {
  const fresh = new Map(rows.map((row) => [rowKey(row), row]));
  const decided = [...plan.decided].flatMap(([key, each]) => {
    const row = fresh.get(key);
    if (row === undefined) return [[key, each] as const];
    if (row.confidence === "protected" && each.row.confidence !== "protected") return [];
    const decision = possible(row, each.decision);
    return decision === null ? [] : [[key, { row, decision }] as const];
  });
  return {
    sure: plan.sure,
    out: new Map([...plan.out].map(([key, seen]) => [key, fresh.get(key) ?? seen] as const)),
    decided: new Map(decided),
  };
}

export const drifted = (stored: SectionPlan, plan: SectionPlan): boolean =>
  [...stored.decided].some(([key, each]) => plan.decided.get(key)?.decision !== each.decision);

export function settled(plan: SectionPlan, done: ReadonlySet<string> | null): SectionPlan {
  const ran = (key: string) => done === null || done.has(key);
  return {
    sure: plan.sure,
    out: new Map([
      ...plan.out,
      ...[...plan.decided]
        .filter(([key, each]) => ran(key) && each.row.confidence === "sure")
        .map(([key, each]) => [key, each.row] as const),
    ]),
    decided: without(plan.decided, ran),
  };
}

export const pickSure = (plan: SectionPlan, sure: boolean): SectionPlan => ({
  sure,
  out: new Map(),
  decided: new Map([...plan.decided].filter(([, d]) => d.row.confidence !== "sure" || !sure)),
});

const reachOf = (row: SectionRow, decision: Decision): { emails: number; bytes: number | null } => {
  if (decision !== "trash") return { emails: row.archivableEmails, bytes: row.archivableBytes };
  return row.confidence === "protected"
    ? { emails: row.emails, bytes: row.sizeBytes }
    : { emails: row.actionableEmails, bytes: row.actionableBytes };
};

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

interface Stays {
  readonly senders: number;
  readonly emails: number;
  readonly one: { readonly row: SectionRow; readonly kept: boolean } | null;
}

export interface PlanSummary {
  readonly archive: Line;
  readonly trash: Line;
  readonly unsubscribe: Line;
  readonly keep: Line;
  readonly stays: Stays;
  readonly senders: number;
}

const decisionsOf = (plan: SectionPlan) => [...plan.decided.values()];

const changedOf = (plan: SectionPlan): SectionRow[] =>
  plan.sure ? [...plan.out.values(), ...decisionsOf(plan).map((d) => d.row)] : [];

type Totals = SectionTotals["sure"];

const NO_TOTALS: Totals = {
  senders: 0,
  emails: 0,
  sizeBytes: null,
  unsubscribable: 0,
  archivableSenders: 0,
  archivableEmails: 0,
  archivableBytes: null,
};

function staysOf(plan: SectionPlan, totals: SectionTotals, bulk: Totals): Stays {
  const kept = decisionsOf(plan)
    .filter((each) => each.decision === "keep")
    .map((each) => each.row);
  const decidedSure = decisionsOf(plan)
    .map((each) => each.row)
    .filter((row) => row.confidence === "sure");
  const sum = (rows: readonly SectionRow[]) => rows.reduce((all, row) => all + row.emails, 0);
  const senders = totals.sure.senders - bulk.senders - decidedSure.length + kept.length;
  const named = [...(plan.sure ? plan.out.values() : []), ...kept];
  const only = named.length === 1 ? named[0] : undefined;
  return {
    senders: Math.max(0, senders),
    emails: Math.max(0, totals.sure.emails - bulk.emails - sum(decidedSure) + sum(kept)),
    one: senders === 1 && only !== undefined ? { row: only, kept: kept.includes(only) } : null,
  };
}

export function summarize(
  plan: SectionPlan,
  totals: SectionTotals,
  outside: Totals,
  type: CleanupType,
): PlanSummary {
  const lines: Record<Decision, Line> = {
    archive: NONE,
    trash: NONE,
    unsubscribe: NONE,
    keep: NONE,
  };
  const bulk = plan.sure ? outside : NO_TOTALS;
  const decision = SECTION_DECISION[type];
  if (decision === "trash") lines.trash = add(NONE, bulk.senders, bulk.emails, bulk.sizeBytes);
  else {
    if (decision === "unsubscribe") lines.unsubscribe = add(NONE, bulk.unsubscribable, 0, null);
    lines.archive = add(NONE, bulk.archivableSenders, bulk.archivableEmails, bulk.archivableBytes);
  }
  for (const { row, decision: own } of decisionsOf(plan)) {
    const { emails, bytes } = reachOf(row, own);
    if (own === "unsubscribe") {
      lines.unsubscribe = add(lines.unsubscribe, 1, 0, null);
      lines.archive = add(lines.archive, 1, emails, bytes);
    } else if (own === "keep") lines.keep = add(lines.keep, 1, 0, null);
    else lines[own] = add(lines[own], 1, emails, bytes);
  }
  return {
    ...lines,
    stays: staysOf(plan, totals, bulk),
    // A sure sender with nothing to archive or unsubscribe from is not one the plan reaches.
    senders:
      (decision === "trash"
        ? bulk.senders
        : Math.max(bulk.archivableSenders, decision === "unsubscribe" ? bulk.unsubscribable : 0)) +
      decisionsOf(plan).length,
  };
}

export const exceptOf = (plan: SectionPlan) =>
  changedOf(plan).map((row) => ({ accountId: row.accountId, senderKey: row.senderKey }));

export function stepsOf(plan: SectionPlan, type: CleanupType) {
  const except = new Map<string, string[]>();
  for (const row of changedOf(plan))
    except.set(row.accountId, [...(except.get(row.accountId) ?? []), row.senderKey]);
  return {
    bulk: plan.sure ? SECTION_DECISION[type] : null,
    except,
    single: decisionsOf(plan),
  };
}
