import { useState } from "react";
import type { CleanupType } from "#renderer/lib/cleanup-types.ts";
import {
  type Decision,
  decide,
  decisionOf,
  EMPTY_PLAN,
  forget,
  pickSure,
  reconcile,
  rowKey,
  type SectionPlan,
  type SectionRow,
  toggle,
} from "./section-plan.ts";

/**
 * The section's plan as the person shapes it, with every change undoable one step at a time (z). What it hands out is
 * always reconciled with `rows`, the senders as loaded now, so the rows, the bar, the confirmation and the run agree.
 */
export function useSectionPlan(type: CleanupType, rows: readonly SectionRow[]) {
  const [history, setHistory] = useState<readonly SectionPlan[]>([]);
  const [stored, setPlan] = useState<SectionPlan>(EMPTY_PLAN);
  const plan = reconcile(stored, rows);
  /** The protected sender waiting for its explicit confirm line before it can be picked (ADR 0012). */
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
    /** The sender left the section: out of the plan, and out of every step z could bring back. */
    forget: (key: string) => {
      setPlan((now) => forget(now, key));
      setHistory((past) => past.map((each) => forget(each, key)));
      setConfirming((now) => (now === key ? null : now));
    },
    reset: () => {
      setHistory([]);
      setPlan(EMPTY_PLAN);
    },
  };
}
