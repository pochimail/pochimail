import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useState } from "react";
import { PanelHead } from "#renderer/lib/panel-head.tsx";
import { PanelState } from "#renderer/lib/panel-state.tsx";
import { TYPE_LABELS } from "#renderer/lib/type-labels.ts";
import { useReading } from "#renderer/lib/use-cleanup-moves.ts";
import type { CleanupType } from "#shared/cleanup-moves.ts";
import type { PlanOutcome } from "#shared/plan-runner.ts";
import { rowKey } from "#shared/plan-runner.ts";
import { useMoveSheet } from "./move-sheet.ts";
import { nothingState } from "./nothing-state.ts";
import { PlanActions, PlanFailed, PlanFoot, PlanProgress } from "./plan-bar.tsx";
import { SectionControlsContext } from "./section-controls.ts";
import { SectionGroups } from "./section-groups.tsx";
import { SectionLoading } from "./section-nothing.tsx";
import { exceptOf, type PlanSummary, summarize } from "./section-plan.ts";
import { SectionStatus } from "./section-status.tsx";
import { SenderPanel } from "./sender-panel.tsx";
import { useSectionActions } from "./use-section-actions.ts";
import { useOutsideTotals, useSectionData } from "./use-section-data.ts";
import { GROUP_ORDER, useGroupPages } from "./use-section-groups.ts";
import { useSectionPlan } from "./use-section-plan.ts";
import { useSectionView } from "./use-section-view.ts";

export function CleanupSection({ type }: { readonly type: CleanupType }) {
  const t = useT();
  const { back, close } = useMoveSheet();
  const data = useSectionData(type);
  const read = useReading(data.accountIds);
  const groups = useGroupPages(type, data.accountIds);
  const loaded = GROUP_ORDER.flatMap((confidence) => groups[confidence].rows);
  const shaped = useSectionPlan(type, loaded);
  const actions = useSectionActions(type, data.accountIds);
  const [outcome, setOutcome] = useState((): PlanOutcome | null => null);
  const totals = data.totals.data;
  const outside = useOutsideTotals(type, data.accountIds, exceptOf(shaped.plan), totals);
  const busy = actions.apply.isPending;
  const nothing = nothingState(read, data.totals, outcome);
  const view = useSectionView(type, {
    groups,
    loaded,
    shaped,
    listed: nothing === undefined,
  });

  const title = t(TYPE_LABELS[type]);
  if (nothing !== undefined || totals === undefined)
    return (
      <>
        <PanelHead back={back}>{title}</PanelHead>
        {nothing === "loading" && <SectionLoading reading={read.reading} />}
        {nothing === "failed" && (
          <PanelState
            line={t("section.error")}
            onRetry={() => {
              read.retry();
              void data.totals.refetch();
            }}
          />
        )}
        {nothing === "empty" && <PanelState line={t("state.emptyCategory.title")} />}
      </>
    );
  const { plan } = shaped;
  const summary = outside.sure === undefined ? null : summarize(plan, totals, outside.sure, type);
  const confirm = (counted: PlanSummary) => {
    actions.undo.reset();
    actions.apply.mutate(
      { plan, planned: counted.archive.emails + counted.trash.emails },
      {
        onSuccess: (done) => {
          setOutcome(done);
          shaped.ran(done.done, !done.failed);
          view.close();
        },
      },
    );
  };

  return (
    <SectionControlsContext value={view.controls}>
      <fieldset disabled={view.locked} className="contents">
        {view.openedNow !== null && (
          <SenderPanel
            key={rowKey(view.openedNow)}
            backTo={title}
            row={view.openedNow}
            onClose={view.close}
          />
        )}
        <div hidden={view.openedNow !== null} className="contents [&[hidden]]:hidden">
          <PanelHead back={back}>{title}</PanelHead>
          <SectionStatus
            type={type}
            working={view.working}
            outcome={outcome}
            undo={actions.undo.data}
            onUndo={actions.undo.mutate}
          />
          <SectionGroups
            groups={groups}
            totals={totals}
            allSure={shaped.plan.sure}
            onPickSure={shaped.pickSure}
            unfolded={view.unfolded}
            onUnfold={view.setUnfolded}
          />
          {outside.failed && <PlanFailed onRetry={outside.retry} />}
          {!outside.failed && summary !== null && (busy || summary.senders > 0) && (
            <PlanFoot>
              {busy && <PlanProgress summary={summary} moved={actions.moved} />}
              {!busy && (
                <PlanActions
                  summary={summary}
                  ready={outside.fresh}
                  onCancel={close}
                  onConfirm={() => confirm(summary)}
                />
              )}
            </PlanFoot>
          )}
        </div>
      </fieldset>
    </SectionControlsContext>
  );
}
