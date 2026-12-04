import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";
import type { ReactNode } from "react";
import { PlanList, StartHere } from "./plan-list.tsx";
import type { ReviewTarget, Today } from "./plan-view.ts";

/** Today's body: the one Start here, or the ranked plan, or the dashboard on a quiet day. */
export function TodayPanel({
  today,
  quiet,
  t,
  onReview,
}: {
  readonly today: Today;
  /** What shows under Pochi's line when there is no plan. */
  readonly quiet: ReactNode;
  readonly t: T;
  readonly onReview: (target: ReviewTarget) => void;
}) {
  const hasPlan = today.items.length > 0;
  return (
    <>
      {today.start !== undefined && (
        <StartHere start={today.start} rest={today.items} t={t} onReview={onReview} />
      )}
      {today.start === undefined && hasPlan && (
        <PlanList items={today.items} t={t} onReview={onReview} />
      )}
      {today.start === undefined && !hasPlan && quiet}
    </>
  );
}
