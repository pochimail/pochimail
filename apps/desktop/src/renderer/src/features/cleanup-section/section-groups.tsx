import type { SenderConfidence } from "@pochimail/cleanup/policies/sender-confidence";
import { Button } from "@pochimail/ui/components/button";
import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { SectionHeader, SectionTitle } from "#renderer/lib/screen-heading.tsx";
import type { SectionTotals } from "./section-plan.ts";
import { type RowControls, SenderRows } from "./sender-list.tsx";
import {
  GROUP_ORDER,
  type SectionGroupPages,
  type SenderPages,
  type Unfolded,
} from "./use-section-groups.ts";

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

export function SectionGroups({
  groups,
  totals,
  controls,
  allSure,
  onPickSure,
  unfolded,
  onUnfold,
  t,
}: {
  readonly groups: SectionGroupPages;
  readonly totals: SectionTotals;
  readonly controls: RowControls;
  readonly allSure: boolean;
  readonly onPickSure: (sure: boolean) => void;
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
    call: null,
    kept: fold("kept"),
    protected: fold("protected"),
  };
  return (
    <div className="flex flex-col gap-6">
      {GROUP_ORDER.filter((confidence) => totals[confidence].senders > 0).map((confidence) => {
        const { pages, rows } = groups[confidence];
        return (
          <section key={confidence} className="flex flex-col gap-2">
            <SectionHeader className="justify-start gap-x-3">
              <SectionTitle className="m-0">{t(`section.group.${confidence}`)}</SectionTitle>
              <span className="text-ui text-muted-foreground">
                {t("section.group.count", { emails: totals[confidence].emails })}
              </span>
              {action[confidence] && <div className="ml-auto">{action[confidence]}</div>}
            </SectionHeader>
            {unfolded.has(confidence) && (
              <>
                <SenderRows rows={rows} controls={controls} t={t} />
                <More pages={pages} t={t} />
              </>
            )}
          </section>
        );
      })}
    </div>
  );
}
