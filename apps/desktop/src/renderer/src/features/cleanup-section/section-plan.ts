import { type CleanupType, type Decision, SECTION_DECISION } from "#renderer/lib/cleanup-types.ts";
import type { OutputOf } from "#shared/ipc/contract.ts";

export type SectionRow = OutputOf<"review.senders">["items"][number];
export type SectionTotals = OutputOf<"review.section">;

export type { CleanupType, Decision };

export const rowKey = (row: Pick<SectionRow, "accountId" | "senderKey">): string =>
  `${row.accountId}|${row.senderKey}`;

export interface SectionPlan {
  readonly sure: boolean;
  readonly out: ReadonlyMap<string, SectionRow>;
  readonly decided: ReadonlyMap<string, { readonly row: SectionRow; readonly decision: Decision }>;
  readonly loaded?: ReadonlySet<string>;
}

const isLoaded = (plan: SectionPlan, key: string): boolean =>
  plan.loaded === undefined || plan.loaded.has(key);

export const EMPTY_PLAN: SectionPlan = { sure: true, out: new Map(), decided: new Map() };

const possible = (row: SectionRow, decision: Decision): Decision =>
  decision === "unsubscribe" && (!row.canUnsubscribe || row.kept) ? "archive" : decision;

export function decisionOf(plan: SectionPlan, row: SectionRow, type: CleanupType): Decision | null {
  const own = plan.decided.get(rowKey(row));
  if (own !== undefined) return own.decision;
  if (!plan.sure || row.confidence !== "sure" || plan.out.has(rowKey(row))) return null;
  return possible(row, SECTION_DECISION[type]);
}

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

export const forget = (plan: SectionPlan, key: string): SectionPlan => ({
  sure: plan.sure,
  out: new Map([...plan.out].filter(([each]) => each !== key)),
  decided: new Map([...plan.decided].filter(([each]) => each !== key)),
});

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

export const settled = (plan: SectionPlan): SectionPlan => ({
  sure: plan.sure,
  out: new Map([
    ...plan.out,
    ...[...plan.decided]
      .filter(([, each]) => each.row.confidence === "sure")
      .map(([key, each]) => [key, each.row] as const),
  ]),
  decided: new Map(),
});

export const pickSure = (plan: SectionPlan, sure: boolean): SectionPlan => ({
  sure,
  out: new Map(),
  decided: new Map([...plan.decided].filter(([, d]) => d.row.confidence !== "sure" || !sure)),
});

export const toggle = (plan: SectionPlan, row: SectionRow, type: CleanupType): SectionPlan =>
  decide(plan, row, decisionOf(plan, row, type) === null ? SECTION_DECISION[type] : null, type);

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

const changedOf = (plan: SectionPlan): SectionRow[] =>
  plan.sure ? [...plan.out.values(), ...[...plan.decided.values()].map((d) => d.row)] : [];

const decisionsOf = (plan: SectionPlan) => [...plan.decided.values()];

const changedSureOf = (plan: SectionPlan): SectionRow[] =>
  plan.sure
    ? [
        ...[...plan.out.values()].filter((row) => isLoaded(plan, rowKey(row))),
        ...decisionsOf(plan).map((each) => each.row),
      ].filter((row) => row.confidence === "sure")
    : [];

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

function staysOf(plan: SectionPlan, totals: SectionTotals): Stays {
  const kept = decisionsOf(plan)
    .filter((each) => each.decision === "keep")
    .map((each) => each.row);
  const out = plan.sure
    ? [...plan.out.values()].filter(
        (row) => row.confidence === "sure" && isLoaded(plan, rowKey(row)),
      )
    : [];
  const rows = [...out, ...kept];
  const picked = decisionsOf(plan)
    .map((each) => each.row)
    .filter((row) => row.confidence === "sure");
  const unpicked = plan.sure
    ? { senders: 0, emails: 0 }
    : {
        senders: totals.sure.senders - picked.length,
        emails: totals.sure.emails - picked.reduce((sum, row) => sum + row.emails, 0),
      };
  const senders = unpicked.senders + rows.length;
  const only = rows[0];
  return {
    senders,
    emails: unpicked.emails + rows.reduce((sum, row) => sum + row.emails, 0),
    one: senders === 1 && only !== undefined ? { row: only, kept: kept.includes(only) } : null,
  };
}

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
    lines.archive = add(NONE, bulk.senders, bulk.emails, bulk.bytes);
  } else lines[decision] = add(NONE, bulk.senders, bulk.emails, bulk.bytes);
  for (const { row, decision: own } of decisionsOf(plan)) {
    const { emails, bytes } = reachOf(row);
    if (own === "unsubscribe") {
      lines.unsubscribe = add(lines.unsubscribe, 1, 0, null);
      lines.archive = add(lines.archive, 1, emails, bytes);
    } else if (own === "keep") lines.keep = add(lines.keep, 1, 0, null);
    else lines[own] = add(lines[own], 1, emails, bytes);
  }
  return {
    ...lines,
    stays: staysOf(plan, totals),
    senders: bulk.senders + decisionsOf(plan).length,
  };
}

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
