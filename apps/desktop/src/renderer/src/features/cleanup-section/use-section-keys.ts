import { useEffect, useState } from "react";
import { rowKey } from "#shared/plan-runner.ts";
import type { Decision, SectionRow } from "./section-plan.ts";

interface PlanKeys {
  readonly pick: (row: SectionRow) => void;
  readonly choose: (row: SectionRow, decision: Decision) => void;
  readonly openAct: (row: SectionRow) => void;
  readonly undo: () => void;
}

const DECISION_KEYS: Readonly<Record<string, Decision>> = {
  e: "archive",
  "#": "trash",
  u: "unsubscribe",
};
const MOVE_KEYS: Readonly<Record<string, number>> = { j: 1, k: -1 };

const isTyping = (event: KeyboardEvent): boolean => {
  const target = event.target;
  return (
    event.metaKey ||
    event.ctrlKey ||
    event.altKey ||
    (target instanceof HTMLElement &&
      (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)))
  );
};

function keyAction(
  key: string,
  {
    move,
    current,
    plan,
  }: { move: (step: number) => void; current: SectionRow | undefined; plan: PlanKeys },
): (() => void) | undefined {
  const step = MOVE_KEYS[key];
  if (step !== undefined) return () => move(step);
  if (key === "z") return plan.undo;
  if (current === undefined) return undefined;
  const decision = DECISION_KEYS[key];
  if (decision !== undefined) return () => plan.choose(current, decision);
  if (key === "x" || (key === "h" && current.confidence === "protected"))
    return () => plan.pick(current);
  if (key === "a") return () => plan.openAct(current);
  return undefined;
}

const clamp = (at: number, length: number) => Math.min(Math.max(length - 1, 0), Math.max(0, at));

export function useSectionKeys({
  rows,
  plan,
  enabled,
}: {
  readonly rows: readonly SectionRow[];
  readonly plan: PlanKeys;
  readonly enabled: boolean;
}) {
  const [focused, setFocused] = useState<string | null>(null);
  const current = rows.find((row) => rowKey(row) === focused);

  useEffect(() => {
    if (!enabled) return;
    const move = (step: number) => {
      const at = rows.findIndex((row) => rowKey(row) === focused);
      const next = rows[clamp(at + step, rows.length)];
      if (next !== undefined) setFocused(rowKey(next));
    };
    const onKey = (event: KeyboardEvent) => {
      if (isTyping(event)) return;
      const action = keyAction(event.key, { move, current, plan });
      if (action === undefined) return;
      action();
      event.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [enabled, rows, focused, current, plan]);

  return { focused, focus: setFocused };
}
