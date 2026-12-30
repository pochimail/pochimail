import { Icon, type IconName } from "@pochimail/ui/components/icon";
import {
  RecommendationAction,
  RecommendationContent,
  RecommendationDescription,
  RecommendationIcon,
  RecommendationRow,
  RecommendationTitle,
} from "@pochimail/ui/components/recommendation-row";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { ACT_ICON } from "#renderer/lib/move-copy.ts";
import { SectionHeader, SectionTitle } from "#renderer/lib/screen-heading.tsx";
import { rowCopy } from "./plan-copy.ts";
import type { PlanItem } from "./plan-view.ts";

type PlanProps = {
  readonly items: readonly PlanItem[];
  readonly onOpen: (item: PlanItem) => void;
};

const ATTENTION_ICON: Readonly<Record<"waiting" | "deadlines" | "important", IconName>> = {
  waiting: "people",
  deadlines: "clock",
  important: "flag",
};

const iconOf = (item: PlanItem): IconName =>
  item.kind === "cleanup" ? ACT_ICON[item.move.act] : ATTENTION_ICON[item.id];

function PlanRows({ items, onOpen }: PlanProps) {
  const t = useT();
  return (
    <ul className="m-0 flex list-none flex-col divide-y p-0">
      {items.map((item) => {
        const copy = rowCopy(item, t);
        return (
          <RecommendationRow key={item.id}>
            <RecommendationIcon>
              <Icon name={iconOf(item)} />
            </RecommendationIcon>
            <RecommendationContent>
              <RecommendationTitle>{copy.sentence}</RecommendationTitle>
              {copy.reason && <RecommendationDescription>{copy.reason}</RecommendationDescription>}
            </RecommendationContent>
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

export function PlanList({ items, onOpen }: PlanProps) {
  const t = useT();
  return (
    <section aria-labelledby="plan-title" data-slot="pochi-plan" className="flex flex-col gap-2">
      <SectionHeader>
        <SectionTitle id="plan-title">{t("overview.plan.title")}</SectionTitle>
      </SectionHeader>
      <PlanRows items={items} onOpen={onOpen} />
    </section>
  );
}
