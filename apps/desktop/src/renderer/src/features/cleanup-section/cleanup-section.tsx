import { EmptyState } from "@pochimail/ui/components/empty-state";
import { Skeleton } from "@pochimail/ui/components/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@pochimail/ui/components/tabs";
import { type T, useLocale, useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { cn } from "@pochimail/ui/lib/utils";
import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import type { CleanupType } from "#renderer/lib/cleanup-types.ts";
import { PageHeading } from "#renderer/lib/screen-heading.tsx";
import { TYPE_LABELS } from "#renderer/lib/type-labels.ts";
import { DecideStack } from "./decide-stack.tsx";
import { PlanBar } from "./plan-bar.tsx";
import { SectionVoice } from "./pochi-line.tsx";
import { SectionGroups } from "./section-groups.tsx";
import {
  opensInList,
  rowKey,
  type SectionRow,
  type SectionTotals,
  summarize,
} from "./section-plan.ts";
import { mapBoxesOf, SenderMapView } from "./sender-map-view.tsx";
import { OpenedSender } from "./sender-panel.tsx";
import { type PlanOutcome, useSectionActions } from "./use-section-actions.ts";
import {
  FIRST_UNFOLDED,
  GROUP_ORDER,
  useGroupPages,
  useSectionData,
  useSendersReady,
  walkedRows,
} from "./use-section-data.ts";
import { useSectionKeys } from "./use-section-keys.ts";
import { useSectionPlan } from "./use-section-plan.ts";
import { readViewChoice, writeViewChoice } from "./view-choice-store.ts";

type View = "map" | "list" | "decide";

/** Opens the one-by-one stack while senders are the person's call and it is not open yet. */
const oneByOne = (totals: SectionTotals, view: View, open: () => void) =>
  totals.call.senders > 0 && view !== "decide" ? open : undefined;

/** The open sender as loaded now, so its panel says today's figures. */
const latestOf = (rows: readonly SectionRow[], row: SectionRow | null): SectionRow | null =>
  row === null ? null : (rows.find((each) => rowKey(each) === rowKey(row)) ?? row);

const emailsOf = (totals: SectionTotals | undefined): number =>
  totals === undefined
    ? 0
    : (["sure", "call", "kept", "protected"] as const).reduce(
        (all, confidence) => all + totals[confidence].emails,
        0,
      );

/** A section opens on its map, or on its list when the map's own boxes would hold too little of its mail. */
const firstView = (biggest: readonly SectionRow[], emails: number): View =>
  opensInList(
    mapBoxesOf(biggest).reduce((all, box) => all + box.value, 0),
    emails,
  )
    ? "list"
    : "map";

const CONFIDENCES = ["sure", "call", "kept", "protected"] as const;
const sumOf = (totals: SectionTotals, pick: (each: SectionTotals["sure"]) => number) =>
  CONFIDENCES.reduce((all, confidence) => all + pick(totals[confidence]), 0);

/** Map | List in the page header; the one-by-one stack belongs to the list. The choice is kept for every section. */
function ViewSwitch({ view, onView, t }: { view: View; onView: (view: View) => void; t: T }) {
  return (
    <Tabs
      value={view === "map" ? "map" : "list"}
      onValueChange={(value) => {
        const chosen = value === "map" ? "map" : "list";
        writeViewChoice(chosen);
        onView(chosen);
      }}
    >
      <TabsList aria-label={t("section.view.label")}>
        <TabsTrigger value="map">{t("section.view.map")}</TabsTrigger>
        <TabsTrigger value="list">{t("section.view.list")}</TabsTrigger>
      </TabsList>
    </Tabs>
  );
}

type Nothing = "loading" | "failed" | "empty";

/** Why there is nothing to show yet: the read is on its way, it failed, or the section holds no mail. */
const nothingState = (failed: boolean, totals: SectionTotals | undefined): Nothing => {
  if (failed) return "failed";
  return totals === undefined ? "loading" : "empty";
};

/** The section's title over its loading skeleton, its read error with Retry, or the empty state once it holds no mail. */
function NothingYet({
  title,
  state,
  onRetry,
  t,
}: {
  title: string;
  state: Nothing;
  onRetry: () => void;
  t: T;
}) {
  const navigate = useNavigate();
  return (
    <>
      <PageHeading title={title} />
      {state === "loading" && <Skeleton className="h-40" />}
      {state === "failed" && (
        <EmptyState
          role="alert"
          title={t("section.error")}
          action={{ label: t("overview.retry"), onClick: onRetry }}
        />
      )}
      {state === "empty" && (
        <EmptyState
          role="status"
          pose="happy"
          title={t("state.emptyCategory.title")}
          description={t("state.emptyCategory.body")}
          action={{
            label: t("action.backToOverview"),
            onClick: () => void navigate({ to: "/overview" }),
          }}
        />
      )}
    </>
  );
}

/**
 * A cleanup section: Pochi's line and pre-picks, the senders as a map or as a list grouped by how sure Pochi is, the
 * sender panel, the one-by-one stack, and one sticky plan confirmed once.
 */
export function CleanupSection({ type }: { readonly type: CleanupType }) {
  const t = useT();
  const locale = useLocale();
  const data = useSectionData(type);
  const groups = useGroupPages(type, data.accountIds);
  const loaded = [...GROUP_ORDER.flatMap((confidence) => groups[confidence].rows), ...data.biggest];
  const shaped = useSectionPlan(type, loaded);
  const actions = useSectionActions(type, data.accountIds);
  const [chosenView, setView] = useState((): View | null => readViewChoice());
  const [unfolded, setUnfolded] = useState(FIRST_UNFOLDED);
  const [opened, setOpened] = useState((): SectionRow | null => null);
  const [outcome, setOutcome] = useState((): PlanOutcome | null => null);
  const senders = useSendersReady(() => {
    shaped.reset();
    setOpened(null);
  });
  // The section waits for its map read too: choosing Map or List before it lands would flip the view once it does.
  const totals = data.mapLoading ? undefined : data.totals.data;
  const busy = actions.apply.isPending;
  // Nothing is picked or confirmed while senders are prepared or a plan runs: rows may change keys under the person.
  const locked = busy || senders.preparing;
  const emails = emailsOf(totals);
  const view = chosenView ?? firstView(data.biggest, emails);
  const keys = useSectionKeys({
    rows: view === "list" ? walkedRows(groups, unfolded) : [],
    stack: groups.call.rows,
    stacking: view === "decide",
    plan: {
      decisionOf: shaped.decisionOf,
      pick: shaped.pick,
      decide: shaped.decide,
      undo: shaped.undo,
    },
    enabled: !locked && totals !== undefined,
  });

  const title = t(TYPE_LABELS[type]);
  if (totals === undefined || (emails === 0 && outcome === null))
    return (
      <NothingYet
        title={title}
        state={nothingState(data.totals.isError, totals)}
        onRetry={() => void data.totals.refetch()}
        t={t}
      />
    );
  const senderCount = sumOf(totals, (each) => each.senders);
  const { plan } = shaped;
  const openedNow = latestOf(loaded, opened);
  const summary = summarize(plan, totals, type);
  const confirm = () => {
    // A new plan gets its own Undo, whatever happened to the last one's.
    actions.undo.reset();
    actions.apply.mutate(
      { plan, planned: summary.archive.emails + summary.trash.emails },
      {
        onSuccess: (done) => {
          setOutcome(done);
          shaped.reset();
          setOpened(null);
        },
      },
    );
  };

  return (
    <>
      <PageHeading
        title={title}
        note={t("section.note", { emails, senders: senderCount })}
        actions={<ViewSwitch view={view} onView={setView} t={t} />}
      />
      <SectionVoice
        type={type}
        totals={totals}
        busy={busy}
        senders={senders}
        outcome={outcome}
        undone={actions.undo.isSuccess}
        onUndo={actions.undo.mutate}
        onOneByOne={oneByOne(totals, view, () => setView("decide"))}
        t={t}
      />
      <fieldset disabled={locked} className="contents">
        <div
          className={cn(
            "grid min-w-0 gap-6",
            opened !== null && view !== "decide" && "@desktop:grid-cols-[minmax(0,1fr)_20rem]",
          )}
        >
          {view === "map" && (
            <SenderMapView
              rows={data.biggest}
              senders={senderCount}
              emails={emails}
              isPicked={(row) => shaped.decisionOf(row) !== null}
              selected={opened === null ? null : rowKey(opened)}
              onOpen={setOpened}
              onTail={() => setView("list")}
              t={t}
              locale={locale}
            />
          )}
          {view === "list" && (
            <SectionGroups
              groups={groups}
              totals={totals}
              controls={{
                decisionOf: shaped.decisionOf,
                onPick: shaped.pick,
                onOpen: setOpened,
                focused: keys.focused,
                confirming: shaped.confirming,
                onConfirm: shaped.confirmProtected,
                onCancel: shaped.cancelProtected,
              }}
              allSure={shaped.plan.sure}
              onPickSure={shaped.pickSure}
              onDecideOneByOne={() => setView("decide")}
              unfolded={unfolded}
              onUnfold={setUnfolded}
              t={t}
            />
          )}
          {view === "decide" && (
            <DecideStack
              type={type}
              rows={groups.call.rows}
              index={keys.stackAt}
              decisionOf={shaped.decisionOf}
              onDecide={shaped.decide}
              onMove={keys.moveStack}
              onClose={() => setView("list")}
              t={t}
            />
          )}
          {view !== "decide" && (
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
          )}
        </div>
        <PlanBar summary={summary} busy={busy} moved={actions.moved} onConfirm={confirm} t={t} />
      </fieldset>
    </>
  );
}
