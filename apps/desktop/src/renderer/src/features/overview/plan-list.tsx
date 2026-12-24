import { Icon, type IconName } from "@pochimail/ui/components/icon";
import { RecommendationRow } from "@pochimail/ui/components/recommendation-row";
import { StampTag } from "@pochimail/ui/components/stamp-tag";
import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { ACT_ICON } from "#renderer/lib/move-copy.ts";
import { SECTION_TITLE_CLASS } from "#renderer/lib/screen-heading.tsx";
import { rowCopy, sizeOf } from "./plan-copy.ts";
import type { PlanItem } from "./plan-view.ts";

type PlanProps = {
  readonly items: readonly PlanItem[];
  readonly pick: PlanItem | undefined;
  readonly t: T;
  readonly onOpen: (item: PlanItem) => void;
};

const ATTENTION_ICON: Readonly<Record<"waiting" | "deadlines" | "important", IconName>> = {
  waiting: "people",
  deadlines: "clock",
  important: "flag",
};

const iconOf = (item: PlanItem): IconName =>
  item.kind === "cleanup" ? ACT_ICON[item.move.act] : ATTENTION_ICON[item.id];

function PlanRows({ items, pick, t, onOpen }: PlanProps) {
  return (
    <ul className="m-0 flex list-none flex-col divide-y p-0">
      {items.map((item) => {
        const copy = rowCopy(item, t);
        const size = sizeOf(item, t);
        return (
          <RecommendationRow
            key={item.id}
            icon={<Icon name={iconOf(item)} />}
            sentence={
              item === pick ? (
                <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  {copy.sentence}
                  <StampTag>{t("overview.plan.pick")}</StampTag>
                </span>
              ) : (
                copy.sentence
              )
            }
            reason={copy.reason}
            {...(size === undefined ? {} : { size })}
            reviewLabel={
              item.kind === "cleanup"
                ? t("cleanup.move.review", { count: item.move.senders })
                : copy.action
            }
            onReview={() => onOpen(item)}
          />
        );
      })}
    </ul>
  );
}

export function PlanList({ items, pick, t, onOpen }: PlanProps) {
  return (
    <section aria-labelledby="plan-title" data-slot="pochi-plan" className="flex flex-col gap-2">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id="plan-title" className={SECTION_TITLE_CLASS}>
          {t("overview.plan.title")}
        </h2>
        <p className="m-0 text-caption text-muted-foreground">{t("overview.clean.never")}</p>
      </div>
      <PlanRows items={items} pick={pick} t={t} onOpen={onOpen} />
    </section>
  );
}
