import type { EmailType } from "@pochimail/classification/model/email-type";
import { RecommendationRow } from "@pochimail/ui/components/recommendation-row";
import { SignalRow } from "@pochimail/ui/components/signal-row";
import { Skeleton } from "@pochimail/ui/components/skeleton";
import { StorageBar } from "@pochimail/ui/components/storage-bar";
import { type T, useLocale, useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { deviceLabel } from "@pochimail/ui/i18n/locale.ts";
import type { UserLocale } from "@pochimail/ui/i18n/messages.ts";
import { cn } from "@pochimail/ui/lib/utils";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { queryKeys } from "../../lib/query/keys.ts";
import { useScanStatus } from "../../lib/scan-status.tsx";
import { PAGE_MAIN_CLASS, PageHeading, SECTION_TITLE_CLASS } from "../../lib/screen-heading.tsx";
import { sinceLabel } from "../../lib/since-label.ts";
import { freeSizeLabel } from "../../lib/size-label.ts";
import { useWorkerClient } from "../../lib/worker-context.tsx";
import { FiguresSection } from "./figures-section.tsx";
import { NoFiguresState } from "./no-figures-state.tsx";
import {
  type CleanRowView,
  cleanRows,
  cleanSplit,
  type OverviewData,
  overviewView,
  type ReviewTarget,
  type RowView,
  signalRows,
} from "./overview-figures.ts";
import { PlanSection } from "./plan-section.tsx";
import { SummarySheet } from "./summary-sheet.tsx";
import { SUMMARY_FOCUS_TARGET_ID, useSummarySheet } from "./use-summary-sheet.ts";

/** The route's account scopes both reads; no account means All accounts (#110). */
const scopeInput = (accountId: string | undefined): { accountId?: string } =>
  accountId === undefined ? {} : { accountId };

type SectionProps = {
  t: T;
  locale: UserLocale;
  onReview: (target: ReviewTarget) => void;
};

function CleanUpSection({
  data,
  rows,
  t,
  locale,
  onReview,
}: SectionProps & { data: OverviewData; rows: CleanRowView[] }) {
  const { deletable, keep } = cleanSplit(data);
  const { deletableSize, totalSize } = data.figures;
  return (
    <section aria-labelledby="clean-title" className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 id="clean-title" className={SECTION_TITLE_CLASS}>
          {t("overview.clean.title")}
        </h2>
        <p className="text-ui text-muted-foreground">{t("overview.clean.never")}</p>
      </div>
      {rows.length === 0 ? (
        <p className="text-muted-foreground">{t("overview.nothingToClean")}</p>
      ) : (
        <>
          <div className="flex flex-col gap-1">
            <p className="grid grid-cols-[4.5rem_minmax(0,1fr)] items-baseline gap-x-4">
              <span className="font-display text-title leading-none font-title tracking-title tabular-nums">
                {deletable.toLocaleString(locale)}
              </span>
              <span className="text-muted-foreground">
                {t("overview.clean.headline", { total: data.scanned })}
              </span>
            </p>
            {deletableSize > 0 && (
              <p className="col-start-2 text-ui text-muted-foreground">
                {freeSizeLabel(deletableSize, totalSize, t)}
              </p>
            )}
          </div>
          <StorageBar
            summary={t("overview.clean.summary", { total: data.scanned })}
            segments={[
              ...(keep > 0
                ? [
                    {
                      id: "keep",
                      label: t("overview.clean.keep"),
                      value: keep,
                      size: t("overview.email.count", { count: keep }),
                      pattern: "solid" as const,
                    },
                  ]
                : []),
              {
                id: "deletable",
                label: t("overview.clean.free"),
                value: deletable,
                size: t("overview.email.count", { count: deletable }),
                pattern: "hatched" as const,
              },
            ]}
          />
          <ul className="m-0 flex list-none flex-col divide-y p-0">
            {rows.map((row) => (
              <RecommendationRow
                key={row.id}
                sentence={row.label}
                reason={row.detail}
                reviewLabel={row.action}
                onReview={() => onReview(row.review)}
              />
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

function CatchSection({ rows, t, locale, onReview }: SectionProps & { rows: RowView[] }) {
  return (
    <section aria-labelledby="catch-title" className="flex flex-col gap-2">
      <h2 id="catch-title" className={SECTION_TITLE_CLASS}>
        {t("overview.catch.title")}
      </h2>
      {rows.length === 0 ? (
        <p className="text-muted-foreground">{t("overview.nothingToCatch")}</p>
      ) : (
        <ul className="m-0 flex list-none flex-col divide-y p-0">
          {rows.map((row) => (
            <SignalRow
              key={row.id}
              figure={row.count.toLocaleString(locale)}
              title={row.label}
              detail={row.detail}
              reviewLabel={row.action}
              onReview={() => onReview(row.review)}
            />
          ))}
        </ul>
      )}
    </section>
  );
}

export function OverviewPage() {
  const t = useT();
  const client = useWorkerClient();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { account } = useSearch({ strict: false });
  const accounts = useQuery({
    queryKey: queryKeys.accounts(),
    queryFn: () => client.call("accounts.list"),
  });
  const summary = useSummarySheet(client, queryClient, scopeInput(account));
  const deviceName = useQuery({
    queryKey: queryKeys.deviceName(),
    queryFn: () => client.call("device.name"),
  });
  const overview = useQuery({
    queryKey: queryKeys.overview(account),
    queryFn: () => client.call("overview.get", scopeInput(account)),
  });
  const scopedAccounts = (accounts.data ?? []).filter(
    (a) => account === undefined || a.id === account,
  );
  const scan = useScanStatus(scopedAccounts.map((a) => a.id));
  // No scan runs and no mail is stored yet: starting again is the retry (a start while one runs shares that job).
  const startSync = useMutation({
    mutationFn: () =>
      Promise.all(scopedAccounts.map((a) => client.call("scan.start", { accountId: a.id }))),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["scan", "status"] }),
  });

  const locale = useLocale();
  const device = deviceLabel(deviceName.data ?? "device", locale);
  const data = overview.data;
  const goToType = (category: EmailType, filter?: ReviewTarget["review"]) =>
    void navigate({
      to: "/type/$typeId",
      params: { typeId: category },
      search: (prev) => (filter === undefined ? prev : { ...prev, review: filter }),
    });
  const review = (target: ReviewTarget) => goToType(target.category, target.review);

  const view = overviewView(data, overview.isError, scopedAccounts.length > 0);
  const rows = data === undefined ? [] : cleanRows(data, t);
  const signals = data === undefined ? [] : signalRows(data, t);

  return (
    <main className={cn(PAGE_MAIN_CLASS, "@container")}>
      <PageHeading
        id={SUMMARY_FOCUS_TARGET_ID}
        title={t("overview.title")}
        note={
          <>
            {accounts.data ? t("overview.accounts", { count: scopedAccounts.length }) : null}
            {scan.lastRun === null ? null : (
              <span className="ml-3">
                {t("scan.dock.last", {
                  when: sinceLabel(scan.lastRun.at, Date.now(), locale, t),
                  count: scan.lastRun.processed,
                })}
              </span>
            )}
          </>
        }
        action={
          summary.digest?.ready === true ? (
            <SummarySheet
              open={summary.open}
              onOpenChange={summary.setOpen}
              digest={summary.digest}
              device={device}
              cadence={summary.cadence}
              onCadenceChange={summary.selectCadence}
              onReview={goToType}
            />
          ) : undefined
        }
      />

      {view === "loading" && (
        <div role="status" aria-label={t("overview.loading")} className="flex flex-col gap-3">
          <Skeleton className="h-16" />
          <Skeleton className="h-16" />
          <Skeleton className="h-40" />
        </div>
      )}
      <NoFiguresState
        view={view}
        t={t}
        onRetry={() => void overview.refetch()}
        onConnect={() => void navigate({ to: "/connect" })}
        onSync={() => startSync.mutate()}
      />
      {view === "content" && data !== undefined && (
        <div className="flex flex-col gap-8">
          <PlanSection next={signals[0] ?? rows[0]} t={t} onReview={review} />
          <CatchSection rows={signals} t={t} locale={locale} onReview={review} />
          <CleanUpSection data={data} rows={rows} t={t} locale={locale} onReview={review} />
          <FiguresSection data={data} t={t} locale={locale} />
        </div>
      )}
    </main>
  );
}
