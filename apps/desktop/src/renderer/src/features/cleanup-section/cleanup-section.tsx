import { EmptyState } from "@pochimail/ui/components/empty-state";
import { Skeleton } from "@pochimail/ui/components/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@pochimail/ui/components/tabs";
import { type T, useLocale, useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { cn } from "@pochimail/ui/lib/utils";
import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { PageHeading } from "../../lib/screen-heading.tsx";
import { TYPE_LABELS } from "../../lib/type-labels.ts";
import { DecideStack } from "./decide-stack.tsx";
import { PlanBar } from "./plan-bar.tsx";
import { SectionVoice } from "./pochi-line.tsx";
import { SectionGroups } from "./section-groups.tsx";
import {
  type CleanupType,
  opensInList,
  rowKey,
  type SectionRow,
  type SectionTotals,
  summarize,
} from "./section-plan.ts";
import { mapBoxesOf, SenderMapView } from "./sender-map-view.tsx";
import { OpenedSender } from "./sender-panel.tsx";
import { type PlanOutcome, useSectionActions } from "./use-section-actions.ts";
import { FIRST_UNFOLDED, useGroupPages, useSectionData, walkedRows } from "./use-section-data.ts";
import { useSectionKeys } from "./use-section-keys.ts";
import { useSectionPlan } from "./use-section-plan.ts";

type View = "map" | "list" | "decide";

const CONFIDENCES = ["sure", "call", "kept", "protected"] as const;
const sumOf = (totals: SectionTotals, pick: (each: SectionTotals["sure"]) => number) =>
  CONFIDENCES.reduce((all, confidence) => all + pick(totals[confidence]), 0);

/** Map | List in the page header; the one-by-one stack belongs to the list. */
function ViewSwitch({ view, onView, t }: { view: View; onView: (view: View) => void; t: T }) {
  return (
    <Tabs
      value={view === "map" ? "map" : "list"}
      onValueChange={(value) => onView(value === "map" ? "map" : "list")}
    >
      <TabsList aria-label={t("section.view.label")}>
        <TabsTrigger value="map">{t("section.view.map")}</TabsTrigger>
        <TabsTrigger value="list">{t("section.view.list")}</TabsTrigger>
      </TabsList>
    </Tabs>
  );
}

/** The section's title over its loading skeleton, or over the empty state once it holds no mail. */
function NothingYet({ title, loading, t }: { title: string; loading: boolean; t: T }) {
  const navigate = useNavigate();
  return (
    <>
      <PageHeading title={title} />
      {loading ? (
        <Skeleton className="h-40" />
      ) : (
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
  const shaped = useSectionPlan(type);
  const actions = useSectionActions(type, data.accountIds);
  const [chosenView, setView] = useState((): View | null => null);
  const [unfolded, setUnfolded] = useState(FIRST_UNFOLDED);
  const [opened, setOpened] = useState((): SectionRow | null => null);
  const [outcome, setOutcome] = useState((): PlanOutcome | null => null);
  const totals = data.totals.data;
  const busy = actions.apply.isPending;
  const keys = useSectionKeys({
    rows: walkedRows(groups, unfolded),
    stack: groups.call.rows,
    stacking: chosenView === "decide",
    plan: { pick: shaped.pick, decide: shaped.decide, undo: shaped.undo },
    enabled: !busy && totals !== undefined,
  });

  const title = t(TYPE_LABELS[type]);
  const emails = totals === undefined ? 0 : sumOf(totals, (each) => each.emails);
  if (totals === undefined || (emails === 0 && outcome === null))
    return <NothingYet title={title} loading={totals === undefined} t={t} />;
  const senders = sumOf(totals, (each) => each.senders);
  const mapEmails = mapBoxesOf(data.biggest).reduce((all, entry) => all + entry.value, 0);
  const view: View = chosenView ?? (opensInList(mapEmails, emails) ? "list" : "map");
  const confirm = () =>
    actions.apply.mutate(shaped.plan, {
      onSuccess: (done) => {
        setOutcome(done);
        shaped.reset();
        setOpened(null);
      },
    });

  return (
    <>
      <PageHeading
        title={title}
        note={t("section.note", { emails, senders })}
        actions={<ViewSwitch view={view} onView={setView} t={t} />}
      />
      <SectionVoice
        type={type}
        totals={totals}
        busy={busy}
        outcome={outcome}
        undone={actions.undo.isSuccess}
        onUndo={actions.undo.mutate}
        onOneByOne={
          totals.call.senders > 0 && view !== "decide" ? () => setView("decide") : undefined
        }
        t={t}
      />
      <div
        className={cn(
          "grid min-w-0 gap-6",
          opened !== null && view !== "decide" && "@desktop:grid-cols-[minmax(0,1fr)_20rem]",
        )}
      >
        {view === "map" && (
          <SenderMapView
            rows={data.biggest}
            senders={senders}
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
            row={opened}
            accounts={data.accounts}
            type={type}
            decisionOf={shaped.decisionOf}
            onDecide={shaped.decide}
            onClose={() => setOpened(null)}
            t={t}
          />
        )}
      </div>
      <PlanBar
        summary={summarize(shaped.plan, totals, type)}
        busy={busy}
        moved={actions.moved}
        onConfirm={confirm}
        t={t}
      />
    </>
  );
}
