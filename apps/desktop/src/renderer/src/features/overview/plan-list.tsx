import { RecommendationRow } from "@pochimail/ui/components/recommendation-row";
import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { SECTION_TITLE_CLASS } from "../../lib/screen-heading.tsx";
import { rowCopy, sizeOf } from "./plan-copy.ts";
import type { PlanItem, ReviewTarget } from "./plan-view.ts";

type PlanProps = {
  readonly t: T;
  readonly onReview: (target: ReviewTarget) => void;
};

function PlanRows({ items, t, onReview }: PlanProps & { readonly items: readonly PlanItem[] }) {
  return (
    <ul className="m-0 flex list-none flex-col divide-y p-0">
      {items.map((item) => {
        const copy = rowCopy(item, t);
        const size = sizeOf(item, t);
        return (
          <RecommendationRow
            key={item.id}
            sentence={copy.sentence}
            reason={copy.reason}
            {...(size === undefined ? {} : { size })}
            reviewLabel={copy.action}
            onReview={() => onReview(item.review)}
          />
        );
      })}
    </ul>
  );
}

/** The ranked plan: one list, mail that needs you first, then the clean-ups, without the row Pochi leads with. */
export function PlanList({
  items,
  t,
  onReview,
}: PlanProps & { readonly items: readonly PlanItem[] }) {
  return (
    <section aria-labelledby="plan-title" data-slot="pochi-plan" className="flex flex-col gap-2">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id="plan-title" className={SECTION_TITLE_CLASS}>
          {t("overview.plan.title")}
        </h2>
        <p className="m-0 text-caption text-muted-foreground">{t("overview.clean.never")}</p>
      </div>
      <PlanRows items={items} t={t} onReview={onReview} />
    </section>
  );
}
