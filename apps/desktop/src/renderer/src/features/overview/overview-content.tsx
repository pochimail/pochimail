import { EmptyState, EmptyStateTitle } from "@pochimail/ui/components/empty-state";
import { Skeleton } from "@pochimail/ui/components/skeleton";
import { useLocale, useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { Link } from "@tanstack/react-router";
import type { Move } from "#renderer/lib/moves.ts";
import { carryAccount, withMove } from "#renderer/lib/nav-search.ts";
import { ResultsPreview } from "#renderer/lib/results-preview.tsx";
import { sizeLabel } from "#renderer/lib/size-label.ts";
import { type CleanupMoves, useCleanupMoves } from "#renderer/lib/use-cleanup-moves.ts";
import { useTypeCounts } from "#renderer/lib/use-type-counts.ts";
import { busiestType, type NewSince } from "#renderer/lib/whats-new.ts";
import { useWhatsNew } from "#renderer/lib/whats-new-context.tsx";
import { AlongsideAccounts } from "./alongside.tsx";
import { ConnectionsLedger } from "./connections-ledger.tsx";
import { GlanceCaption, GlanceItem, GlanceLine, GlanceValue } from "./glance-line.tsx";
import { MailboxLedger } from "./mailbox-ledger.tsx";
import { canGoSize, ledgerFigures, ledgerRows } from "./mailbox-view.ts";
import type { Alongside } from "./masthead-view.ts";
import type { OverviewData } from "./overview-state.ts";
import { PlanList } from "./plan-list.tsx";
import type { AttentionFilter, PlanItem, Today } from "./plan-view.ts";
import { ReadFailed } from "./read-failed.tsx";
import { useMailboxQuery, useWeekQuery } from "./use-overview-queries.ts";
import type { OpenedSender } from "./waiting-pages.ts";
import { WaitingPreview } from "./waiting-preview.tsx";
import { WeekLedger } from "./week-ledger.tsx";

const READING = new Set(["reading", "sorting", "checking", "queued"]);

function NewFigure({ news }: { readonly news: NewSince }) {
  const t = useT();
  const locale = useLocale();
  const busiest = busiestType(news);
  const figure = (
    <>
      <GlanceValue>{news.total.toLocaleString(locale)}</GlanceValue>
      <GlanceCaption>{t("overview.glance.new")}</GlanceCaption>
    </>
  );
  return (
    <GlanceItem>
      {busiest === undefined ? (
        figure
      ) : (
        <Link to="." search={withMove(busiest)}>
          {figure}
        </Link>
      )}
    </GlanceItem>
  );
}

function CanGoFigure({
  data,
  moves,
}: {
  readonly data: OverviewData;
  readonly moves: readonly Move[];
}) {
  const t = useT();
  // Mail was read and none of it has a size: there is no figure to show.
  if (data.scanned > 0 && data.figures.mailboxSize === 0) return null;
  return (
    <GlanceItem>
      <Link to="." search={withMove("all")}>
        <GlanceValue>{sizeLabel(canGoSize(data, moves), t)}</GlanceValue>
        <GlanceCaption>{t("overview.glance.canGo")}</GlanceCaption>
      </Link>
    </GlanceItem>
  );
}

function DocumentsFigure({ moves }: { readonly moves: CleanupMoves }) {
  const t = useT();
  const locale = useLocale();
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

function QuietWeek({ account }: { readonly account: string | undefined }) {
  const week = useWeekQuery(account, true);
  return (
    <>
      {week.data && <WeekLedger week={week.data} />}
      {!week.data && week.isError && <ReadFailed onRetry={() => void week.refetch()} />}
    </>
  );
}

export function OverviewContent({
  today,
  data,
  account,
  accountIds,
  loaded,
  sorted,
  found,
  alongside,
  onOpen,
  onOpenSheet,
  onOpenPerson,
}: {
  readonly today: Today;
  readonly data: OverviewData;
  readonly account: string | undefined;
  readonly accountIds: readonly string[];
  readonly loaded: boolean;
  readonly sorted: number;
  readonly found: readonly Move[];
  readonly alongside: Alongside | undefined;
  readonly onOpen: (item: PlanItem) => void;
  readonly onOpenSheet: (filter: AttentionFilter) => void;
  readonly onOpenPerson: (person: OpenedSender) => void;
}) {
  const t = useT();
  const locale = useLocale();
  const mailbox = useMailboxQuery(account);
  const counts = useTypeCounts(accountIds, loaded);
  const moves = useCleanupMoves();
  const { news } = useWhatsNew();
  const quiet = today.line.kind === "quiet";
  const reading = READING.has(today.line.kind);
  const nothingFoundYet = reading && sorted === 0 && today.items.length === 0;
  const rows =
    mailbox.data === undefined || counts.data === undefined
      ? undefined
      : ledgerRows(mailbox.data, counts.data);
  return (
    <>
      <GlanceLine aria-label={t("overview.glance.title")}>
        {news === null ? (
          <GlanceItem>
            <GlanceValue>{sorted.toLocaleString(locale)}</GlanceValue>
            <GlanceCaption>{t("overview.glance.sorted", { count: sorted })}</GlanceCaption>
          </GlanceItem>
        ) : (
          <NewFigure news={news} />
        )}
        <GlanceItem>
          <button type="button" onClick={() => onOpenSheet("waiting")}>
            <GlanceValue>{data.waiting.toLocaleString(locale)}</GlanceValue>
            <GlanceCaption>{t("overview.glance.waiting", { count: data.waiting })}</GlanceCaption>
          </button>
        </GlanceItem>
        <CanGoFigure data={data} moves={found} />
        <DocumentsFigure moves={moves} />
      </GlanceLine>
      {nothingFoundYet ? (
        <ResultsPreview className="min-h-[max(--spacing(52),calc(100vh---spacing(96)))]" />
      ) : (
        <div className="grid items-start gap-x-10 gap-y-6.5 [reading-flow:grid-rows] [grid-template-areas:'wait'_'plan'_'mail'] @tablet:grid-cols-[minmax(0,1fr)_--spacing(90)] @tablet:grid-rows-[auto_1fr] @tablet:[grid-template-areas:'plan_wait'_'plan_mail']">
          <div className="flex min-w-0 flex-col gap-6.5 [grid-area:plan]">
            {today.items.length > 0 && <PlanList items={today.items} onOpen={onOpen} />}
            {quiet && (
              <>
                <QuietWeek account={account} />
                <EmptyState size="panel" object="pigeonholes">
                  <EmptyStateTitle>{t("overview.plan.quiet.title")}</EmptyStateTitle>
                </EmptyState>
              </>
            )}
            {!quiet && !reading && today.items.length === 0 && (
              <EmptyState size="panel" object="pigeonholes">
                <EmptyStateTitle>{t("overview.plan.rest.title")}</EmptyStateTitle>
              </EmptyState>
            )}
          </div>
          <div className="flex min-w-0 flex-col gap-6.5 [grid-area:wait]">
            <WaitingPreview
              count={data.waiting}
              onSeeAll={() => onOpenSheet("waiting")}
              onOpen={onOpenPerson}
            />
            {alongside !== undefined && <AlongsideAccounts />}
          </div>
          <div className="flex min-w-0 flex-col gap-6.5 [grid-area:mail]">
            {rows && (
              <MailboxLedger
                figures={ledgerFigures(data, found)}
                rows={rows}
                fresh={news?.types ?? {}}
              />
            )}
            {!rows && (mailbox.isError || counts.isError) && (
              <ReadFailed
                onRetry={() => {
                  void mailbox.refetch();
                  void counts.refetch();
                }}
              />
            )}
            <ConnectionsLedger account={account} />
          </div>
        </div>
      )}
    </>
  );
}
