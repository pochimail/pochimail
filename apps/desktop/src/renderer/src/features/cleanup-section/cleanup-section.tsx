import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useState } from "react";
import type { CleanupType } from "#renderer/lib/cleanup-types.ts";
import { holdsMoves } from "#renderer/lib/moves.ts";
import { PanelHead } from "#renderer/lib/panel-head.tsx";
import { PanelState } from "#renderer/lib/panel-state.tsx";
import type { PlanOutcome } from "#renderer/lib/plan-runner.ts";
import { TYPE_LABELS } from "#renderer/lib/type-labels.ts";
import { useReading } from "#renderer/lib/use-cleanup-moves.ts";
import { useMoveSheet } from "./move-sheet.ts";
import { nothingState } from "./nothing-state.ts";
import { PlanBar } from "./plan-bar.tsx";
import { SectionControlsContext } from "./section-controls.ts";
import { SectionGroups } from "./section-groups.tsx";
import { SectionLoading } from "./section-nothing.tsx";
import {
  exceptOf,
  type PlanSummary,
  rowKey,
  type SectionTotals,
  summarize,
} from "./section-plan.ts";
import { SectionStatus } from "./section-status.tsx";
import { SenderPanel } from "./sender-panel.tsx";
import { useSectionActions } from "./use-section-actions.ts";
import { useOutsideTotals, useSectionData } from "./use-section-data.ts";
import { GROUP_ORDER, useGroupPages } from "./use-section-groups.ts";
import { useSectionPlan } from "./use-section-plan.ts";
import { useSectionView } from "./use-section-view.ts";

const emailsOf = (totals: SectionTotals | undefined): number =>
  totals === undefined
    ? 0
    : (["sure", "call", "kept", "protected"] as const).reduce(
        (all, confidence) => all + totals[confidence].emails,
        0,
      );

export function CleanupSection({ type }: { readonly type: CleanupType }) {
  const t = useT();
  const { back } = useMoveSheet();
  const data = useSectionData(type);
  const read = useReading(data.accountIds);
  const waiting = holdsMoves(read.reading) || read.status === "pending";
  const failed = data.totals.isError || read.status === "failed";
  const groups = useGroupPages(type, data.accountIds);
  const loaded = GROUP_ORDER.flatMap((confidence) => groups[confidence].rows);
  const shaped = useSectionPlan(type, loaded);
  const actions = useSectionActions(type, data.accountIds);
  const [outcome, setOutcome] = useState((): PlanOutcome | null => null);
  const totals = data.totals.data;
  const outside = useOutsideTotals(type, data.accountIds, exceptOf(shaped.plan), totals);
  const emails = emailsOf(totals);
  const view = useSectionView(type, {
    groups,
    loaded,
    shaped,
    listed: !waiting && totals !== undefined,
  });

  const title = t(TYPE_LABELS[type]);
  const nothing = nothingState({
    waiting,
    failed,
    counted: totals !== undefined,
    empty: emails === 0 && outcome === null,
  });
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
          <PlanBar summary={summary} actions={actions} outside={outside} onConfirm={confirm} />
        </div>
      </fieldset>
    </SectionControlsContext>
  );
}
