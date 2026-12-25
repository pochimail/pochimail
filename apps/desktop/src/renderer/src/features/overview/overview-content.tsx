import { EmptyState } from "@pochimail/ui/components/empty-state";
import { NextUp, NextUpNow, NextUpStep } from "@pochimail/ui/components/next-up";
import { Skeleton } from "@pochimail/ui/components/skeleton";
import { type T, useLocale, useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { Link } from "@tanstack/react-router";
import type { Move } from "#renderer/lib/moves.ts";
import { carryAccount } from "#renderer/lib/nav-search.ts";
import { sizeLabel } from "#renderer/lib/size-label.ts";
import { type CleanupMoves, useCleanupMoves } from "#renderer/lib/use-cleanup-moves.ts";
import { useTypeCounts } from "#renderer/lib/use-type-counts.ts";
import { busiestType, type NewSince } from "#renderer/lib/whats-new.ts";
import { useWhatsNew } from "#renderer/lib/whats-new-context.tsx";
import { AlongsideAccounts, AlongsideNext } from "./alongside.tsx";
import { GlanceCaption, GlanceItem, GlanceLine, GlanceValue } from "./glance-line.tsx";
import { MailboxLedger } from "./mailbox-ledger.tsx";
import { canGoSize, ledgerFigures, ledgerRows } from "./mailbox-view.ts";
import type { Alongside } from "./masthead-view.ts";
import type { OverviewData } from "./overview-state.ts";
import { PlanList } from "./plan-list.tsx";
import type { AttentionFilter, PlanItem, Today } from "./plan-view.ts";
import { ReadSlot } from "./read-slot.tsx";
import { useMailboxQuery, useWeekQuery } from "./use-overview-queries.ts";
import { WaitingPreview } from "./waiting-preview.tsx";
import { WeekLedger } from "./week-ledger.tsx";

const READING = new Set(["reading", "sorting", "checking"]);

function NewFigure({
  news,
  t,
  locale,
}: {
  readonly news: NewSince;
  readonly t: T;
  readonly locale: string;
}) {
  const busiest = busiestType(news);
  const people = news.types.personal ?? 0;
  const figure = (
    <>
      <GlanceValue>{news.total.toLocaleString(locale)}</GlanceValue>
      <GlanceCaption>
        {t("overview.glance.new")}
        {people > 0 && ` · ${t("overview.glance.people", { count: people })}`}
      </GlanceCaption>
    </>
  );
  return (
    <GlanceItem>
      {busiest === undefined ? (
        figure
      ) : (
        <Link to="/type/$typeId" params={{ typeId: busiest }} search={carryAccount}>
          {figure}
        </Link>
      )}
    </GlanceItem>
  );
}

function DocumentsFigure({
  moves,
  t,
  locale,
}: {
  readonly moves: CleanupMoves;
  readonly t: T;
  readonly locale: string;
}) {
  if (moves.status === "pending")
    return (
      <GlanceItem aria-hidden="true">
        <Skeleton className="h-11" />
      </GlanceItem>
    );
  if (moves.status !== "ready") return null;
  const { unsaved } = moves.cleanup;
  return (
    <GlanceItem>
      <Link to="/documents" search={carryAccount}>
        <GlanceValue>{unsaved.toLocaleString(locale)}</GlanceValue>
        <GlanceCaption>{t("overview.glance.documents", { count: unsaved })}</GlanceCaption>
      </Link>
    </GlanceItem>
  );
}

function ReadNext({ t }: { readonly t: T }) {
  return (
    <NextUp title={t("overview.next.title")}>
      <NextUpStep
        object="pigeonholes"
        state="now"
        title={
          <>
            {t("overview.next.plan.title")}
            <NextUpNow>{t("overview.next.now")}</NextUpNow>
          </>
        }
        description={t("overview.next.plan.body")}
      />
      <NextUpStep
        object="tray"
        title={t("overview.next.waiting.title")}
        description={t("overview.next.waiting.body")}
      />
      <NextUpStep
        object="folder"
        title={t("overview.next.documents.title")}
        description={t("overview.next.documents.body")}
      />
    </NextUp>
  );
}

export function OverviewContent({
  today,
  data,
  account,
  accountIds,
  loaded,
  sorted,
  scope,
  found,
  alongside,
  onOpen,
  onSheet,
}: {
  readonly today: Today;
  readonly data: OverviewData;
  readonly account: string | undefined;
  readonly accountIds: readonly string[];
  readonly loaded: boolean;
  readonly sorted: number;
  readonly scope: string;
  readonly found: readonly Move[];
  readonly alongside: Alongside | undefined;
  readonly onOpen: (item: PlanItem) => void;
  readonly onSheet: (filter: AttentionFilter) => void;
}) {
  const t = useT();
  const locale = useLocale();
  const mailbox = useMailboxQuery(account);
  const counts = useTypeCounts(accountIds, loaded);
  const moves = useCleanupMoves();
  const { news } = useWhatsNew();
  const quiet = today.line.kind === "quiet";
  const reading = READING.has(today.line.kind);
  const week = useWeekQuery(account, quiet);
  const rows =
    mailbox.data === undefined || counts.data === undefined
      ? undefined
      : ledgerRows(mailbox.data, counts.data);
  const pick =
    today.lead?.kind === "cleanup"
      ? undefined
      : today.items.find((item) => item.kind === "cleanup");

  return (
    <>
      <GlanceLine aria-label={t("overview.glance.title")}>
        {news === null ? (
          <GlanceItem>
            <GlanceValue>{sorted.toLocaleString(locale)}</GlanceValue>
            <GlanceCaption>{t("overview.glance.sorted", { count: sorted })}</GlanceCaption>
          </GlanceItem>
        ) : (
          <NewFigure news={news} t={t} locale={locale} />
        )}
        <GlanceItem>
          <button type="button" onClick={() => onSheet("waiting")}>
            <GlanceValue>{data.waiting.toLocaleString(locale)}</GlanceValue>
            <GlanceCaption>{t("overview.glance.waiting", { count: data.waiting })}</GlanceCaption>
          </button>
        </GlanceItem>
        <GlanceItem>
          <Link to="/cleanup" search={carryAccount}>
            <GlanceValue>{sizeLabel(canGoSize(data, found), t)}</GlanceValue>
            <GlanceCaption>{t("overview.glance.canGo")}</GlanceCaption>
          </Link>
        </GlanceItem>
        <DocumentsFigure moves={moves} t={t} locale={locale} />
      </GlanceLine>
      <div className="grid items-start gap-x-10 gap-y-6.5 [grid-template-areas:'wait'_'plan'_'mail'] @tablet:grid-cols-[minmax(0,1fr)_--spacing(90)] @tablet:grid-rows-[auto_1fr] @tablet:[grid-template-areas:'plan_wait'_'plan_mail']">
        <div className="flex min-w-0 flex-col gap-6.5 [grid-area:plan]">
          {today.items.length > 0 && (
            <PlanList items={today.items} pick={pick} t={t} onOpen={onOpen} />
          )}
          {reading && <ReadNext t={t} />}
          {alongside !== undefined && <AlongsideNext alongside={alongside} t={t} />}
          {quiet && (
            <>
              <ReadSlot
                ready={week.data && <WeekLedger week={week.data} t={t} locale={locale} />}
                failed={week.isError}
                retry={() => void week.refetch()}
                t={t}
              />
              <EmptyState
                size="panel"
                object="pigeonholes"
                title={t("overview.plan.quiet.title")}
                description={t("overview.plan.quiet.body")}
              />
            </>
          )}
          {!quiet && !reading && today.items.length === 0 && (
            <EmptyState
              size="panel"
              object="pigeonholes"
              title={t("overview.plan.rest.title")}
              description={t("overview.plan.rest.body")}
            />
          )}
        </div>
        <div className="flex min-w-0 flex-col gap-6.5 [grid-area:wait]">
          <WaitingPreview count={data.waiting} onSeeAll={() => onSheet("waiting")} t={t} />
          {alongside !== undefined && <AlongsideAccounts t={t} />}
        </div>
        <div className="min-w-0 [grid-area:mail]">
          <ReadSlot
            ready={
              rows && (
                <MailboxLedger
                  figures={ledgerFigures(data, found, rows)}
                  rows={rows}
                  fresh={news?.types ?? {}}
                  scope={scope}
                  t={t}
                  locale={locale}
                />
              )
            }
            failed={mailbox.isError || counts.isError}
            retry={() => {
              void mailbox.refetch();
              void counts.refetch();
            }}
            t={t}
          />
        </div>
      </div>
    </>
  );
}
