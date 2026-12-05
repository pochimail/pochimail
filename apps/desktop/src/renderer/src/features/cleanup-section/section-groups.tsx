import type { SenderConfidence } from "@pochimail/cleanup/policies/sender-confidence";
import { Button } from "@pochimail/ui/components/button";
import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";
import type { SectionTotals } from "./section-plan.ts";
import { type RowControls, SenderGroup, SenderRows } from "./sender-list.tsx";
import {
  GROUP_ORDER,
  type SectionGroupPages,
  type SenderPages,
  type Unfolded,
} from "./use-section-data.ts";

/** The walk's "Show more", while there is more. */
function More({ pages, t }: { pages: SenderPages["pages"]; t: T }) {
  if (!pages.hasNextPage) return null;
  return (
    <Button
      variant="secondary"
      className="self-start"
      disabled={pages.isFetchingNextPage}
      onClick={() => void pages.fetchNextPage()}
    >
      {t("review.list.more")}
    </Button>
  );
}

/**
 * The list view: one group per confidence, each with one action. I'm sure picks all or none; Your call opens the
 * one-by-one stack; Kept and Protected start folded and only unfold.
 */
export function SectionGroups({
  groups,
  totals,
  controls,
  allSure,
  onPickSure,
  onDecideOneByOne,
  unfolded,
  onUnfold,
  t,
}: {
  readonly groups: SectionGroupPages;
  readonly totals: SectionTotals;
  readonly controls: RowControls;
  readonly allSure: boolean;
  readonly onPickSure: (sure: boolean) => void;
  readonly onDecideOneByOne: () => void;
  readonly unfolded: Unfolded;
  readonly onUnfold: (next: Unfolded) => void;
  readonly t: T;
}) {
  const fold = (confidence: SenderConfidence) => (
    <Button
      variant="ghost"
      size="sm"
      aria-expanded={unfolded.has(confidence)}
      onClick={() => {
        const next = new Set(unfolded);
        if (!next.delete(confidence)) next.add(confidence);
        onUnfold(next);
      }}
    >
      {t(unfolded.has(confidence) ? "section.group.hide" : "section.group.show")}
    </Button>
  );
  const action = {
    sure: (
      <Button variant="ghost" size="sm" onClick={() => onPickSure(!allSure)}>
        {t(allSure ? "section.group.pickNone" : "section.group.pickAll")}
      </Button>
    ),
    call: (
      <Button variant="ghost" size="sm" onClick={onDecideOneByOne}>
        {t("section.group.oneByOne")}
      </Button>
    ),
    kept: fold("kept"),
    protected: fold("protected"),
  };
  return (
    <div className="flex flex-col gap-8">
      {GROUP_ORDER.filter((confidence) => totals[confidence].senders > 0).map((confidence) => {
        const { pages, rows } = groups[confidence];
        return (
          <SenderGroup
            key={confidence}
            title={t(`section.group.${confidence}`)}
            count={t("section.group.count", {
              senders: totals[confidence].senders,
              emails: totals[confidence].emails,
            })}
            action={action[confidence]}
            open={unfolded.has(confidence)}
            more={<More pages={pages} t={t} />}
          >
            <SenderRows rows={rows} controls={controls} t={t} />
          </SenderGroup>
        );
      })}
    </div>
  );
}
