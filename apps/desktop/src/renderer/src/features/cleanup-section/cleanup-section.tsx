import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useLocation } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import type { CleanupType } from "#renderer/lib/cleanup-types.ts";
import { holdsMoves } from "#renderer/lib/moves.ts";
import { YOUR_CALL } from "#renderer/lib/nav-search.ts";
import { PanelHead } from "#renderer/lib/panel-head.tsx";
import type { PlanOutcome } from "#renderer/lib/plan-runner.ts";
import { useMoving } from "#renderer/lib/query/review-queries.ts";
import { TYPE_LABELS } from "#renderer/lib/type-labels.ts";
import { useReading } from "#renderer/lib/use-cleanup-moves.ts";
import { PlanBar, PlanFailed } from "./plan-bar.tsx";
import { SectionGroups } from "./section-groups.tsx";
import { nothingState, SectionNothing } from "./section-nothing.tsx";
import {
  actsOf,
  exceptOf,
  type PlanSummary,
  rowKey,
  type SectionRow,
  type SectionTotals,
  summarize,
} from "./section-plan.ts";
import { SectionStatus } from "./section-status.tsx";
import { OpenedSender } from "./sender-panel.tsx";
import { useSectionActions } from "./use-section-actions.ts";
import { useOutsideTotals, useSectionData } from "./use-section-data.ts";
import { FIRST_UNFOLDED, GROUP_ORDER, useGroupPages, walkedRows } from "./use-section-groups.ts";
import { useSectionKeys } from "./use-section-keys.ts";
import { useSectionPlan } from "./use-section-plan.ts";
import { useSendersReady } from "./use-senders-ready.ts";

const latestOf = (rows: readonly SectionRow[], row: SectionRow | null): SectionRow | null =>
  row === null ? null : (rows.find((each) => rowKey(each) === rowKey(row)) ?? row);

const keyedRows = (walked: readonly SectionRow[], covering: SectionRow | null) =>
  covering === null ? walked : [covering];

const emailsOf = (totals: SectionTotals | undefined): number =>
  totals === undefined
    ? 0
    : (["sure", "call", "kept", "protected"] as const).reduce(
        (all, confidence) => all + totals[confidence].emails,
        0,
      );

export function CleanupSection({
  type,
  back,
  onClose,
}: {
  readonly type: CleanupType;
  readonly back?: { readonly label: string; readonly onBack: () => void } | undefined;
  readonly onClose: () => void;
}) {
  const t = useT();
  const data = useSectionData(type);
  const read = useReading(data.accountIds);
  const waiting = holdsMoves(read.reading) || read.status === "pending";
  const failed = data.totals.isError || read.status === "failed";
  const groups = useGroupPages(type, data.accountIds);
  const loaded = GROUP_ORDER.flatMap((confidence) => groups[confidence].rows);
  const shaped = useSectionPlan(type, loaded);
  const actions = useSectionActions(type, data.accountIds);
  const landing = useLocation({ select: (location) => location.hash === YOUR_CALL });
  const [unfolded, setUnfolded] = useState(() =>
    landing ? new Set([...FIRST_UNFOLDED, "call" as const]) : FIRST_UNFOLDED,
  );
  const [toFocus, setToFocus] = useState(landing);
  const [actOpen, setActOpen] = useState((): string | null => null);
  const [opened, setOpened] = useState((): SectionRow | null => null);
  const [outcome, setOutcome] = useState((): PlanOutcome | null => null);
  const senders = useSendersReady(() => {
    shaped.reset();
    setOpened(null);
  });
  const totals = data.totals.data;
  const outside = useOutsideTotals(type, data.accountIds, exceptOf(shaped.plan), totals);
  const busy = actions.apply.isPending;
  const moving = useMoving();
  const locked = moving || senders.preparing;
  const emails = emailsOf(totals);
  const returnTo = useRef<HTMLElement | null>(null);
  const openedNow = latestOf(loaded, opened);
  const keys = useSectionKeys({
    rows: keyedRows(walkedRows(groups, unfolded), openedNow),
    plan: {
      pick: shaped.pick,
      choose: shaped.choose,
      openAct: (row) => setActOpen(rowKey(row)),
      undo: shaped.undo,
    },
    enabled: !waiting && !locked && totals !== undefined && actOpen === null,
  });
  // The list stays mounted under a sender, so going back lands on the row that opened it.
  useEffect(() => {
    if (openedNow === null) returnTo.current?.focus();
  }, [openedNow]);
  const firstCall = groups.call.rows[0];
  if (toFocus && firstCall !== undefined) {
    setToFocus(false);
    keys.focus(rowKey(firstCall));
  }

  const title = t(TYPE_LABELS[type]);
  if (waiting || failed || totals === undefined || (emails === 0 && outcome === null))
    return (
      <>
        <PanelHead title={title} back={back} />
        <SectionNothing
          state={nothingState(waiting, failed, totals)}
          onRetry={() => {
            read.retry();
            void data.totals.refetch();
          }}
          reading={read.reading}
        />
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
          setOpened(null);
        },
      },
    );
  };

  return (
    <fieldset disabled={locked} className="contents">
      {openedNow !== null && (
        <OpenedSender
          backTo={title}
          row={openedNow}
          accounts={data.accounts}
          type={type}
          decisionOf={shaped.decisionOf}
          onDecide={shaped.decide}
          onClose={() => setOpened(null)}
          onLeft={(row) => {
            shaped.forget(rowKey(row));
            setOpened(null);
          }}
        />
      )}
      <div hidden={openedNow !== null} className="contents [&[hidden]]:hidden">
        <PanelHead title={title} back={back} />
        <SectionStatus
          type={type}
          busy={moving}
          senders={senders}
          outcome={outcome}
          undo={actions.undo.data}
          onUndo={actions.undo.mutate}
        />
        <SectionGroups
          groups={groups}
          totals={totals}
          controls={{
            decisionOf: shaped.decisionOf,
            onPick: shaped.pick,
            acts: (row) => actsOf(row, type),
            onChoose: shaped.choose,
            actOpen,
            onActOpen: setActOpen,
            onOpen: (row) => {
              returnTo.current = document.activeElement as HTMLElement | null;
              setOpened(row);
              keys.focus(rowKey(row));
            },
            focused: keys.focused,
            opened: opened === null ? null : rowKey(opened),
            confirming: shaped.confirming,
            onConfirm: shaped.confirmProtected,
            onCancel: shaped.cancelProtected,
          }}
          allSure={shaped.plan.sure}
          onPickSure={shaped.pickSure}
          unfolded={unfolded}
          onUnfold={setUnfolded}
        />
        {outside.failed && <PlanFailed onRetry={outside.retry} />}
        {!outside.failed && summary !== null && (
          <PlanBar
            summary={summary}
            busy={busy}
            ready={outside.fresh}
            moved={actions.moved}
            onCancel={onClose}
            onConfirm={() => confirm(summary)}
          />
        )}
      </div>
    </fieldset>
  );
}
