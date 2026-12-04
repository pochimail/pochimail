import { Button } from "@pochimail/ui/components/button";
import { RecommendationRow } from "@pochimail/ui/components/recommendation-row";
import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { SECTION_TITLE_CLASS } from "../../lib/screen-heading.tsx";
import { sizeLabel } from "../../lib/size-label.ts";
import { rowCopy } from "./plan-copy.ts";
import type { PlanItem, ReviewTarget } from "./plan-view.ts";

type PlanProps = {
  readonly t: T;
  readonly onReview: (target: ReviewTarget) => void;
};

/** What a row says it frees: a clean-up with a known size. */
const sizeOf = (item: PlanItem, t: T): string | undefined =>
  item.kind === "cleanup" && item.size > 0 ? sizeLabel(item.size, t) : undefined;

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

/** The ranked plan: one list, mail that needs you first, then the clean-ups. */
export function PlanList({
  items,
  t,
  onReview,
}: PlanProps & { readonly items: readonly PlanItem[] }) {
  return (
    <section aria-labelledby="plan-title" data-slot="pochi-plan" className="flex flex-col gap-2">
      <div className="flex flex-col gap-1">
        <h2 id="plan-title" className={SECTION_TITLE_CLASS}>
          {t("overview.plan.title")}
        </h2>
        <p className="m-0 text-ui text-muted-foreground">{t("overview.clean.never")}</p>
      </div>
      <PlanRows items={items} t={t} onReview={onReview} />
    </section>
  );
}

/** First time: one place to start, then the rest of the plan when the person is ready. */
export function StartHere({
  start,
  rest,
  t,
  onReview,
}: PlanProps & { readonly start: PlanItem; readonly rest: readonly PlanItem[] }) {
  const copy = rowCopy(start, t);
  const size = sizeOf(start, t);
  return (
    <div className="flex flex-col gap-8">
      <section
        aria-labelledby="start-title"
        data-slot="start-here"
        className="flex flex-col gap-4 rounded-xl border border-pick bg-pick-soft p-5 @tablet:flex-row @tablet:items-center @tablet:justify-between"
      >
        <div className="flex min-w-0 flex-col gap-1">
          <h2
            id="start-title"
            className="m-0 text-overline font-semibold tracking-overline text-pick-ink uppercase"
          >
            {t("overview.start.title")}
          </h2>
          <p className="m-0 font-display text-title-sm leading-heading font-title tracking-title text-balance">
            {copy.sentence}
          </p>
          <p className="m-0 flex flex-wrap gap-x-3 text-ui text-muted-foreground">
            {size === undefined ? null : (
              <span className="font-medium text-foreground tabular-nums">{size}</span>
            )}
            <span>{copy.reason}</span>
          </p>
        </div>
        <Button className="shrink-0" onClick={() => onReview(start.review)}>
          {copy.action}
        </Button>
      </section>
      {rest.length > 0 && (
        <section aria-labelledby="then-title" className="flex flex-col gap-2">
          <h2 id="then-title" className={SECTION_TITLE_CLASS}>
            {t("overview.start.then")}
          </h2>
          <PlanRows items={rest} t={t} onReview={onReview} />
        </section>
      )}
    </div>
  );
}
