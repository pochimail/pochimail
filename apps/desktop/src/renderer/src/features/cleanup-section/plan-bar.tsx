import { Button } from "@pochimail/ui/components/button";
import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useState } from "react";
import { sizeLabel } from "../../lib/size-label.ts";
import type { PlanSummary } from "./section-plan.ts";

const emailsOf = (summary: PlanSummary) => summary.archive.emails + summary.trash.emails;

/** The plan in one line: senders, emails, and the space it frees only when Trash is in it (ADR 0012). */
function headline(summary: PlanSummary, t: T): string {
  return [
    t("section.plan.senders", { count: summary.senders }),
    t("review.row.emails", { count: emailsOf(summary) }),
    summary.trash.bytes > 0
      ? t("section.plan.frees", { size: sizeLabel(summary.trash.bytes, t) })
      : "",
  ]
    .filter((part) => part !== "")
    .join(" · ");
}

/** What the plan will do, one line per decision, said before anything moves: the one confirmation of a section. */
function Confirmation({ summary, t }: { summary: PlanSummary; t: T }) {
  return (
    <ul className="m-0 flex list-none flex-col gap-1 p-0 text-ui">
      {summary.unsubscribe.senders > 0 && (
        <li>
          {t("section.confirm.unsubscribe", { count: summary.unsubscribe.senders })}{" "}
          <strong>{t("review.confirm.unsubscribe.final")}</strong>
        </li>
      )}
      {summary.archive.emails > 0 && (
        <li>
          {t("section.confirm.archive", {
            count: summary.archive.emails,
            senders: summary.archive.senders,
          })}
        </li>
      )}
      {summary.trash.emails > 0 && (
        <li>
          {t("section.confirm.trash", {
            count: summary.trash.emails,
            senders: summary.trash.senders,
          })}{" "}
          {summary.trash.bytes > 0 &&
            t("section.confirm.frees", { size: sizeLabel(summary.trash.bytes, t) })}{" "}
          {t("review.confirm.trash.undoNote")}
        </li>
      )}
      {summary.keep.senders > 0 && (
        <li>{t("section.confirm.keep", { count: summary.keep.senders })}</li>
      )}
    </ul>
  );
}

/**
 * The plan, sticky at the bottom of the section: one line, then one inline confirmation before anything moves, then
 * real progress while it does. Hidden while the plan is empty.
 */
export function PlanBar({
  summary,
  busy,
  moved,
  onConfirm,
  t,
}: {
  readonly summary: PlanSummary;
  readonly busy: boolean;
  /** Emails moved so far by the running plan. */
  readonly moved: number;
  readonly onConfirm: () => void;
  readonly t: T;
}) {
  const [confirming, setConfirming] = useState(false);
  const total = emailsOf(summary);
  if (summary.senders === 0 && !busy) return null;
  return (
    <section
      aria-label={t("section.plan.label")}
      className="sticky bottom-4 z-10 flex flex-col gap-3 rounded-xl border bg-card p-4 shadow-md"
    >
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <p className="m-0 min-w-0 flex-1 text-ui font-semibold" role="status" aria-live="polite">
          {busy ? t("section.plan.moving", { moved, total }) : headline(summary, t)}
        </p>
        {!busy && !confirming && (
          <Button onClick={() => setConfirming(true)}>{t("section.plan.review")}</Button>
        )}
      </div>
      {busy && (
        <progress
          className="h-1 w-full accent-foreground"
          max={Math.max(total, 1)}
          value={Math.min(moved, total)}
          aria-label={t("section.plan.progress")}
        />
      )}
      {confirming && !busy && (
        <div className="flex flex-col gap-3 border-t pt-3">
          <Confirmation summary={summary} t={t} />
          <div className="flex flex-wrap gap-2">
            <Button
              onClick={() => {
                setConfirming(false);
                onConfirm();
              }}
            >
              {t("section.plan.confirm")}
            </Button>
            <Button variant="ghost" onClick={() => setConfirming(false)}>
              {t("review.confirm.cancel")}
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}
