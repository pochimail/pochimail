import { Button } from "@pochimail/ui/components/button";
import { Mascot } from "@pochimail/ui/components/mascot";
import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { SECTION_TITLE_CLASS } from "../../lib/screen-heading.tsx";
import type { ReviewTarget, RowView } from "./overview-figures.ts";

/** Pochi's plan, first on the page: the one thing worth doing now, said as a sentence with its button, or that nothing needs you. */
export function PlanSection({
  next,
  scanning,
  t,
  onReview,
}: {
  /** The most urgent row: a person waiting before anything to clean up. */
  readonly next: RowView | undefined;
  /** A scan is running, so "nothing needs you" would be a guess. */
  readonly scanning: boolean;
  readonly t: T;
  readonly onReview: (target: ReviewTarget) => void;
}) {
  return (
    <section aria-labelledby="plan-title" data-slot="pochi-plan" className="flex flex-col gap-2">
      <h2 id="plan-title" className={SECTION_TITLE_CLASS}>
        {t("overview.plan.title")}
      </h2>
      <div className="flex items-center gap-4">
        <Mascot size="sm" className="shrink-0" />
        <p className="m-0 min-w-0 flex-1 text-body">
          {next === undefined
            ? t(scanning ? "overview.plan.checking" : "overview.plan.clear")
            : next.plan}
        </p>
        {next === undefined ? null : (
          <Button variant="secondary" size="sm" onClick={() => onReview(next.review)}>
            {next.action}
          </Button>
        )}
      </div>
    </section>
  );
}
