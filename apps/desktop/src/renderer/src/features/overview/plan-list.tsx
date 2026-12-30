import { Icon, type IconName } from "@pochimail/ui/components/icon";
import {
  RecommendationAction,
  RecommendationContent,
  RecommendationDescription,
  RecommendationIcon,
  RecommendationMeta,
  RecommendationRow,
  RecommendationTitle,
} from "@pochimail/ui/components/recommendation-row";
import { StampTag } from "@pochimail/ui/components/stamp-tag";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { ACT_ICON } from "#renderer/lib/move-copy.ts";
import { SectionHeader, SectionNote, SectionTitle } from "#renderer/lib/screen-heading.tsx";
import { rowCopy, sizeOf } from "./plan-copy.ts";
import type { PlanItem } from "./plan-view.ts";

type PlanProps = {
  readonly items: readonly PlanItem[];
  readonly pick: PlanItem | undefined;

  readonly onOpen: (item: PlanItem) => void;
};

const ATTENTION_ICON: Readonly<Record<"waiting" | "deadlines" | "important", IconName>> = {
  waiting: "people",
  deadlines: "clock",
  important: "flag",
};

const iconOf = (item: PlanItem): IconName =>
  item.kind === "cleanup" ? ACT_ICON[item.move.act] : ATTENTION_ICON[item.id];

function PlanRows({ items, pick, onOpen }: PlanProps) {
  const t = useT();
  return (
    <ul className="m-0 flex list-none flex-col divide-y p-0">
      {items.map((item) => {
        const copy = rowCopy(item, t);
        const size = sizeOf(item, t);
        return (
          <RecommendationRow key={item.id}>
            <RecommendationIcon>
              <Icon name={iconOf(item)} />
            </RecommendationIcon>
            <RecommendationContent>
              <RecommendationTitle>
                {item === pick ? (
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    {copy.sentence}
                    <StampTag>{t("overview.plan.pick")}</StampTag>
                  </span>
                ) : (
                  copy.sentence
                )}
              </RecommendationTitle>
              {copy.reason && <RecommendationDescription>{copy.reason}</RecommendationDescription>}
            </RecommendationContent>
            {size !== undefined && <RecommendationMeta>{size}</RecommendationMeta>}
            <RecommendationAction onClick={() => onOpen(item)}>
              {item.kind === "cleanup"
                ? t("cleanup.move.review", { count: item.move.senders })
                : copy.action}
            </RecommendationAction>
          </RecommendationRow>
        );
      })}
    </ul>
  );
}

export function PlanList({ items, pick, onOpen }: PlanProps) {
  const t = useT();
  return (
    <section aria-labelledby="plan-title" data-slot="pochi-plan" className="flex flex-col gap-2">
      <SectionHeader>
        <SectionTitle id="plan-title">{t("overview.plan.title")}</SectionTitle>
        <SectionNote>{t("overview.clean.never")}</SectionNote>
      </SectionHeader>
      <PlanRows items={items} pick={pick} onOpen={onOpen} />
    </section>
  );
}
