import { useEffect, useState } from "react";
import { type Decision, rowKey, type SectionRow } from "./section-plan.ts";

/** What the keys change in the plan; nothing moves before the confirmation. */
interface PlanKeys {
  readonly decisionOf: (row: SectionRow) => Decision | null;
  /** Picks the sender; an unpicked protected one gets its confirm line first (ADR 0012). */
  readonly pick: (row: SectionRow) => void;
  readonly decide: (row: SectionRow, decision: Decision) => void;
  readonly undo: () => void;
}

const DECISION_KEYS: Readonly<Record<string, Decision>> = {
  e: "archive",
  "#": "trash",
  u: "unsubscribe",
};
const MOVE_KEYS: Readonly<Record<string, number>> = { j: 1, k: -1 };

/** Typing in a field, or a chord, is never a section key. */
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

/** What one key does on the current sender, or undefined when it does nothing. */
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
  // A protected sender is decided only once its confirm line was accepted: until then the key opens that line.
  const needsConfirm = current.confidence === "protected" && plan.decisionOf(current) === null;
  if (decision !== undefined && needsConfirm) return () => plan.pick(current);
  if (decision !== undefined) return () => plan.decide(current, decision);
  if (key === "x" || (key === "h" && current.confidence === "protected"))
    return () => plan.pick(current);
  return undefined;
}

const clamp = (at: number, length: number) => Math.min(Math.max(length - 1, 0), Math.max(0, at));

/**
 * The section's keys while it is on screen: j/k move between senders (or cards of the one-by-one stack), x picks,
 * e # u decide, h picks a protected sender after its confirm line, z takes back the last plan change.
 */
export function useSectionKeys({
  rows,
  stack,
  stacking,
  plan,
  enabled,
}: {
  /** The senders the list shows, in order; none while the map is on screen, so a row key never acts on a sender out of sight. */
  readonly rows: readonly SectionRow[];
  /** The one-by-one stack's senders, while it is open. */
  readonly stack: readonly SectionRow[];
  readonly stacking: boolean;
  readonly plan: PlanKeys;
  readonly enabled: boolean;
}) {
  const [focused, setFocused] = useState<string | null>(null);
  const [stackAt, setStackAt] = useState(0);
  const focusedRow = rows.find((row) => rowKey(row) === focused);
  const current = stacking ? stack[stackAt] : focusedRow;

  useEffect(() => {
    if (!enabled) return;
    const move = (step: number) => {
      if (stacking) return setStackAt((at) => clamp(at + step, stack.length + 1));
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
  }, [enabled, stacking, rows, stack, focused, current, plan]);

  return {
    focused,
    stackAt,
    moveStack: (step: number) => setStackAt((at) => clamp(at + step, stack.length + 1)),
  };
}
