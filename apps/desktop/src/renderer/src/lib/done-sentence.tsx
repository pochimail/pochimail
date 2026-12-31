import { Button } from "@pochimail/ui/components/button";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import type { PlanOutcome } from "./plan-runner.ts";
import type { UndoCounts } from "./use-undo-batches.ts";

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
  const restored =
    undo !== undefined &&
    undo.failed === 0 &&
    undo.notApplied === 0 &&
    undo.irreversible <= outcome.finalUnsubscribes;
  const counts = { moved: outcome.moved, unsubscribed: outcome.unsubscribed };
  const left = [
    outcome.notUnsubscribed > 0
      ? ` ${t("section.done.notUnsubscribed", { count: outcome.notUnsubscribed })}`
      : "",
    outcome.left > 0 ? ` ${t("section.done.left", { count: outcome.left })}` : "",
  ].join("");
  const waiting = outcome.waiting > 0 ? t("section.done.waiting", { count: outcome.waiting }) : "";
  const moved = outcome.moved > 0 || outcome.unsubscribed > 0;
  // "Done" would be wrong when everything is still waiting.
  const done =
    waiting === ""
      ? t("section.done", counts)
      : [moved ? t("section.done", counts) : "", waiting].filter(Boolean).join(" ");
  return (
    <>
      <span
        key={undo === undefined ? "done" : "undone"}
        ref={takeLostFocus}
        tabIndex={-1}
        className="rounded-bar outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {undo === undefined && `${done}${left}`}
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
