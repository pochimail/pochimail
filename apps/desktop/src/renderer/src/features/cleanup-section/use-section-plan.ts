import { useState } from "react";
import { type CleanupType, possible, SECTION_DECISION } from "#shared/cleanup-moves.ts";
import { rowKey } from "#shared/plan-runner.ts";
import {
  type Decision,
  decide,
  decisionOf,
  drifted,
  EMPTY_PLAN,
  forget,
  pickSure,
  reconcile,
  type SectionPlan,
  type SectionRow,
  settled,
} from "./section-plan.ts";

export function useSectionPlan(type: CleanupType, rows: readonly SectionRow[]) {
  const [history, setHistory] = useState<readonly SectionPlan[]>([]);
  const [stored, setPlan] = useState<SectionPlan>(EMPTY_PLAN);
  const plan = reconcile(stored, rows);
  if (drifted(stored, plan)) setPlan(plan);
  const [confirming, setConfirming] = useState<{ key: string; decision: Decision } | null>(null);
  const change = (next: SectionPlan) => {
    setConfirming(null);
    setHistory((past) => [...past, plan]);
    setPlan(next);
  };
  const choose = (row: SectionRow, decision: Decision | null) => {
    if (decision !== null && possible(row, decision) === null) return;
    const now = decisionOf(plan, row, type);
    const unpicked = now === null || now === "keep";
    if (decision !== null && decision !== "keep" && row.confidence === "protected" && unpicked)
      setConfirming({ key: rowKey(row), decision });
    else change(decide(plan, row, decision, type));
  };
  return {
    plan,
    confirming: confirming?.key ?? null,
    decisionOf: (row: SectionRow) => decisionOf(plan, row, type),
    choose,
    pick: (row: SectionRow) =>
      choose(row, decisionOf(plan, row, type) === null ? SECTION_DECISION[type] : null),
    confirmProtected: (row: SectionRow) => {
      if (confirming !== null) change(decide(plan, row, confirming.decision, type));
    },
    cancelProtected: () => setConfirming(null),
    decide: (row: SectionRow, decision: Decision | null) =>
      change(decide(plan, row, decision, type)),
    pickSure: (sure: boolean) => change(pickSure(plan, sure)),
    undo: () => {
      const last = history.at(-1);
      if (last === undefined) return;
      setConfirming(null);
      setHistory(history.slice(0, -1));
      setPlan(last);
    },
    forget: (key: string) => {
      setPlan((now) => forget(now, key));
      setHistory((past) => past.map((each) => forget(each, key)));
      setConfirming((now) => (now?.key === key ? null : now));
    },
    ran: (done: readonly string[], whole: boolean) => {
      setConfirming(null);
      setHistory([]);
      setPlan((now) => settled(now, whole ? null : new Set(done)));
    },
    reset: () => {
      setConfirming(null);
      setHistory([]);
      setPlan(EMPTY_PLAN);
    },
  };
}
