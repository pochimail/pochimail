import { Button } from "@pochimail/ui/components/button";
import { EmptyState } from "@pochimail/ui/components/empty-state";
import { type T, useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { cn } from "@pochimail/ui/lib/utils";
import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import { ArrowLeftIcon } from "lucide-react";
import { type ReactNode, useState } from "react";
import type { CleanupType } from "#renderer/lib/cleanup-types.ts";
import { moveCopy } from "#renderer/lib/move-copy.ts";
import { holdsMoves, moveOf, type Reading } from "#renderer/lib/moves.ts";
import { carryAccount, YOUR_CALL } from "#renderer/lib/nav-search.ts";
import { PochiReading, PochiSays } from "#renderer/lib/pochi-reading.tsx";
import { PageHeading } from "#renderer/lib/screen-heading.tsx";
import { TYPE_LABELS } from "#renderer/lib/type-labels.ts";
import { useReading } from "#renderer/lib/use-cleanup-moves.ts";
import { PlanBar, PlanFailed } from "./plan-bar.tsx";
import { SectionVoice } from "./pochi-line.tsx";
import { SectionGroups } from "./section-groups.tsx";
import {
  actsOf,
  exceptOf,
  type PlanSummary,
  rowKey,
  type SectionRow,
  type SectionTotals,
  summarize,
} from "./section-plan.ts";
import { OpenedSender } from "./sender-panel.tsx";
import { type PlanOutcome, useSectionActions } from "./use-section-actions.ts";
import {
  FIRST_UNFOLDED,
  GROUP_ORDER,
  useGroupPages,
  useOutsideTotals,
  useSectionData,
  useSendersReady,
  walkedRows,
} from "./use-section-data.ts";
import { useSectionKeys } from "./use-section-keys.ts";
import { useSectionPlan } from "./use-section-plan.ts";

const latestOf = (rows: readonly SectionRow[], row: SectionRow | null): SectionRow | null =>
  row === null ? null : (rows.find((each) => rowKey(each) === rowKey(row)) ?? row);

const emailsOf = (totals: SectionTotals | undefined): number =>
  totals === undefined
    ? 0
    : (["sure", "call", "kept", "protected"] as const).reduce(
        (all, confidence) => all + totals[confidence].emails,
        0,
      );

const CONFIDENCES = ["sure", "call", "kept", "protected"] as const;
const sumOf = (totals: SectionTotals, pick: (each: SectionTotals["sure"]) => number) =>
  CONFIDENCES.reduce((all, confidence) => all + pick(totals[confidence]), 0);

function noteOf(type: CleanupType, totals: SectionTotals, t: T): string {
  const move = moveOf(type, totals);
  if (move.emails > 0)
    return `${moveCopy(move, t).title} · ${t("section.plan.senders", { count: move.senders })}`;
  return `${t(TYPE_LABELS[type])} · ${t("section.note", {
    emails: emailsOf(totals),
    senders: sumOf(totals, (each) => each.senders),
  })}`;
}

type Nothing = "loading" | "failed" | "empty";

const nothingState = (
  waiting: boolean,
  failed: boolean,
  totals: SectionTotals | undefined,
): Nothing => {
  if (waiting) return "loading";
  if (failed) return "failed";
  return totals === undefined ? "loading" : "empty";
};

function Loading({ reading, t }: { readonly reading: Reading | null; readonly t: T }) {
  return holdsMoves(reading) ? (
    <PochiReading reading={reading} t={t} />
  ) : (
    <PochiSays thinking title={t("section.loading")} />
  );
}

function AllMoves({ t }: { readonly t: T }) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
      <Button asChild variant="ghost" size="sm">
        <Link to="/cleanup" search={carryAccount}>
          <ArrowLeftIcon aria-hidden="true" />
          {t("section.allMoves")}
        </Link>
      </Button>
      <p className="m-0 min-w-0 flex-[1_1_20rem] text-caption text-muted-foreground">
        {t("section.moveNote")}
      </p>
    </div>
  );
}

function NothingYet({
  title,
  state,
  onRetry,
  t,
  children,
}: {
  title: string;
  state: Nothing;
  onRetry: () => void;
  t: T;
  children: ReactNode;
}) {
  const navigate = useNavigate();
  const toOverview = () => void navigate({ to: "/overview" });
  return (
    <>
      <PageHeading title={title} />
      {state === "loading" && (
        <>
          <AllMoves t={t} />
          {children}
        </>
      )}
      {state === "failed" && (
        <EmptyState
          role="alert"
          object="pigeonholes"
          title={t("section.error")}
          action={{ label: t("overview.retry"), onClick: onRetry }}
        />
      )}
      {state === "empty" && (
        <EmptyState
          role="status"
          object="pigeonholes"
          title={t("state.emptyCategory.title")}
          description={t("state.emptyCategory.body")}
          action={{ label: t("action.backToOverview"), onClick: toOverview }}
        />
      )}
    </>
  );
}

export function CleanupSection({ type }: { readonly type: CleanupType }) {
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
  const locked = busy || senders.preparing;
  const emails = emailsOf(totals);
  const keys = useSectionKeys({
    rows: walkedRows(groups, unfolded),
    plan: {
      pick: shaped.pick,
      choose: shaped.choose,
      openAct: (row) => setActOpen(rowKey(row)),
      undo: shaped.undo,
    },
    enabled: !waiting && !locked && totals !== undefined && actOpen === null,
  });
  const firstCall = groups.call.rows[0];
  if (toFocus && firstCall !== undefined) {
    setToFocus(false);
    keys.focus(rowKey(firstCall));
  }

  const title = t(TYPE_LABELS[type]);
  if (waiting || failed || totals === undefined || (emails === 0 && outcome === null))
    return (
      <NothingYet
        title={title}
        state={nothingState(waiting, failed, totals)}
        onRetry={() => {
          read.retry();
          void data.totals.refetch();
        }}
        t={t}
      >
        <Loading reading={read.reading} t={t} />
      </NothingYet>
    );
  const { plan } = shaped;
  const openedNow = latestOf(loaded, opened);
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
    <>
      <PageHeading title={t("nav.cleanUp")} note={noteOf(type, totals, t)} />
      <AllMoves t={t} />
      <SectionVoice
        type={type}
        totals={totals}
        busy={busy}
        senders={senders}
        outcome={outcome}
        undone={actions.undo.isSuccess}
        onUndo={actions.undo.mutate}
        t={t}
      />
      <fieldset disabled={locked} className="contents">
        <div
          className={cn(
            "grid min-w-0 grid-cols-[minmax(0,1fr)] gap-6",
            opened !== null && "@desktop:grid-cols-[minmax(0,1fr)_20rem]",
          )}
        >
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
            t={t}
          />
          <OpenedSender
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
            t={t}
          />
        </div>
        {outside.failed && <PlanFailed onRetry={outside.retry} t={t} />}
        {!outside.failed && summary !== null && (
          <PlanBar
            summary={summary}
            busy={busy}
            ready={outside.fresh}
            moved={actions.moved}
            onConfirm={() => confirm(summary)}
            t={t}
          />
        )}
      </fieldset>
    </>
  );
}
