import { Button } from "@pochimail/ui/components/button";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import type { PlanOutcome, SectionRow } from "#shared/plan-runner.ts";
import { useSenderNames } from "./use-sender-names.ts";
import type { UndoCounts } from "./use-undo-batches.ts";

const NAMED_MAX = 5;

/** The sentence naming the senders still subscribed, the first few of a long list. */
export function useNotUnsubscribed(rows: readonly SectionRow[]): string {
  const t = useT();
  const shown = rows.slice(0, NAMED_MAX);
  const { nameOf } = useSenderNames(shown);
  if (rows.length === 0) return "";
  const names = new Set(
    shown.map((row) => nameOf(row.accountId, row.messageId) ?? row.domain ?? ""),
  );
  return t("section.done.notUnsubscribed", {
    names: [...names].join(t("list.separator")),
    more: rows.length - shown.length,
  });
}

const takeLostFocus = (line: HTMLElement | null) => {
  // Lost focus rests on the body, or on the sheet around the line.
  if (line !== null && document.activeElement?.contains(line)) line.focus();
};

export function DoneSentence({
  outcome,
  undo,
  onUndo,
}: {
  readonly outcome: PlanOutcome;
  readonly undo: UndoCounts | undefined;
  readonly onUndo: () => void;
}) {
  const t = useT();
  const stillOn = useNotUnsubscribed(outcome.notUnsubscribed);
  const restored =
    undo !== undefined &&
    undo.failed === 0 &&
    undo.notApplied === 0 &&
    undo.irreversible <= outcome.finalUnsubscribes;
  const counts = { moved: outcome.moved, unsubscribed: outcome.unsubscribed };
  const moved = outcome.moved > 0 || outcome.unsubscribed > 0;
  // Only what happened: "0 emails moved" after a Keep reads as a move that failed.
  const done = [
    moved ? t("section.done", counts) : "",
    outcome.kept > 0 ? t("section.done.kept", { count: outcome.kept }) : "",
    outcome.waiting > 0 ? t("section.done.waiting", { count: outcome.waiting }) : "",
    stillOn,
    outcome.left > 0 ? t("section.done.left", { count: outcome.left }) : "",
  ]
    .filter(Boolean)
    .join(" ");
  return (
    <>
      <span
        key={undo === undefined ? "done" : "undone"}
        ref={takeLostFocus}
        tabIndex={-1}
        className="rounded-bar outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {undo === undefined && (done || t("section.done.nothing"))}
        {restored && t("section.undone", counts)}
        {undo !== undefined && !restored && t("section.undo.partly")}
      </span>{" "}
      {!restored && outcome.batchIds.length > 0 && (
        <Button variant="link" className="h-auto min-h-0 p-0 align-baseline" onClick={onUndo}>
          {t("section.undo")}
        </Button>
      )}
    </>
  );
}
