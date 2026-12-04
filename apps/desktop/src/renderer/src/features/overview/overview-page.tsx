import { Skeleton } from "@pochimail/ui/components/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@pochimail/ui/components/tabs";
import { useLocale, useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { cn } from "@pochimail/ui/lib/utils";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { useScanStatus } from "../../lib/scan-status.tsx";
import { PAGE_MAIN_CLASS, PageHeading } from "../../lib/screen-heading.tsx";
import { useSelectedAccounts } from "../../lib/use-selected-accounts.ts";
import { DashboardPanel } from "./dashboard-panel.tsx";
import { NoFiguresState } from "./no-figures-state.tsx";
import { overviewView } from "./overview-state.ts";
import { pochiCopy } from "./plan-copy.ts";
import { pochiState, type ReviewTarget, todayPlan } from "./plan-view.ts";
import { PochiVoice } from "./pochi-voice.tsx";
import { TodayPanel } from "./today-panels.tsx";
import { useActivityQuery, useOverviewQuery } from "./use-overview-queries.ts";

/** Overview: Pochi's line in the header, then Today (the plan) or Your mailbox (the dashboard). */
export function OverviewPage() {
  const t = useT();
  const locale = useLocale();
  const navigate = useNavigate();
  const { account, tab } = useSearch({ strict: false });
  const { list: accounts, accountIds, loaded } = useSelectedAccounts();
  const overview = useOverviewQuery(account);
  const activity = useActivityQuery(account);
  const scan = useScanStatus(accountIds);
  const data = overview.data;
  const view = overviewView(data, overview.isError, accountIds.length > 0);
  // A failed read of the log must not claim "nothing has changed yet": it falls back to the returning view.
  const returning = activity.isError ? true : activity.data;
  const today =
    data === undefined || returning === undefined
      ? undefined
      : todayPlan(data, { returning, scanning: scan.active });

  const review = ({ category, review }: ReviewTarget) =>
    void navigate({
      to: "/type/$typeId",
      params: { typeId: category },
      search: { ...(account === undefined ? {} : { account }), review },
    });
  const selectTab = (next: string) =>
    void navigate({
      to: ".",
      search: (prev) => ({ ...prev, tab: next === "mailbox" ? "mailbox" : undefined }),
    });

  const dashboard = (overviewData: NonNullable<typeof data>) => (
    <DashboardPanel
      account={account}
      overview={overviewData}
      accounts={accounts}
      t={t}
      locale={locale}
    />
  );
  const content =
    view === "content" && data !== undefined && today !== undefined ? { data, today } : undefined;
  const voice = content === undefined ? undefined : pochiCopy(content.today.line, t);

  return (
    <Tabs asChild value={tab ?? "today"} onValueChange={selectTab}>
      <main className={cn(PAGE_MAIN_CLASS, "@container")}>
        <PageHeading
          title={t("overview.title")}
          note={loaded ? t("overview.accounts", { count: accountIds.length }) : null}
          actions={
            view === "content" ? (
              <TabsList aria-label={t("overview.tab.label")}>
                <TabsTrigger value="today">{t("overview.tab.today")}</TabsTrigger>
                <TabsTrigger value="mailbox">{t("overview.tab.mailbox")}</TabsTrigger>
              </TabsList>
            ) : undefined
          }
        />
        {(view === "loading" || (view === "content" && content === undefined)) && (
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
        />
        {content !== undefined && voice !== undefined && (
          <>
            <PochiVoice
              state={pochiState(content.today.line)}
              from={t("overview.pochi.from")}
              title={voice.title}
              detail={voice.detail}
            />
            <TabsContent value="today">
              <TodayPanel
                today={content.today}
                quiet={dashboard(content.data)}
                t={t}
                onReview={review}
              />
            </TabsContent>
            <TabsContent value="mailbox">{dashboard(content.data)}</TabsContent>
          </>
        )}
      </main>
    </Tabs>
  );
}
