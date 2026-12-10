import { useState } from "react";
import type { CleanupType } from "#renderer/lib/cleanup-types.ts";
import {
  type Decision,
  decide,
  decisionOf,
  drifted,
  EMPTY_PLAN,
  forget,
  pickSure,
  reconcile,
  rowKey,
  type SectionPlan,
  type SectionRow,
  settled,
  toggle,
} from "./section-plan.ts";

export function useSectionPlan(type: CleanupType, rows: readonly SectionRow[]) {
  const [history, setHistory] = useState<readonly SectionPlan[]>([]);
  const [stored, setPlan] = useState<SectionPlan>(EMPTY_PLAN);
  const plan = reconcile(stored, rows);
  if (drifted(stored, plan)) setPlan(plan);
  const [confirming, setConfirming] = useState<string | null>(null);
  const change = (next: SectionPlan) => {
    setHistory((past) => [...past, plan]);
    setPlan(next);
  };
  return {
    plan,
    confirming,
    decisionOf: (row: SectionRow) => decisionOf(plan, row, type),
    pick: (row: SectionRow) => {
      if (row.confidence === "protected" && decisionOf(plan, row, type) === null)
        setConfirming(rowKey(row));
      else change(toggle(plan, row, type));
    },
    confirmProtected: (row: SectionRow) => {
      setConfirming(null);
      change(toggle(plan, row, type));
    },
    cancelProtected: () => setConfirming(null),
    decide: (row: SectionRow, decision: Decision | null) =>
      change(decide(plan, row, decision, type)),
    pickSure: (sure: boolean) => change(pickSure(plan, sure)),
    undo: () => {
      const last = history.at(-1);
      if (last === undefined) return;
      setHistory(history.slice(0, -1));
      setPlan(last);
    },
    forget: (key: string) => {
      setPlan((now) => forget(now, key));
      setHistory((past) => past.map((each) => forget(each, key)));
      setConfirming((now) => (now === key ? null : now));
    },
    ran: (done: readonly string[], whole: boolean) => {
      const after = (each: SectionPlan) => settled(each, whole ? null : new Set(done));
      setPlan(after);
      setHistory((past) => (whole ? [] : past.map(after)));
    },
    reset: () => {
      setHistory([]);
      setPlan(EMPTY_PLAN);
    },
  };
}
