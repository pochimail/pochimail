import { Skeleton } from "@pochimail/ui/components/skeleton";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { cn } from "@pochimail/ui/lib/utils";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { PAGE_MAIN_CLASS, PageHeading } from "#renderer/lib/screen-heading.tsx";
import { useSelectedAccounts } from "#renderer/lib/use-selected-accounts.ts";
import { NoFiguresState } from "./no-figures-state.tsx";
import { OverviewContent } from "./overview-content.tsx";
import { useToday } from "./use-today.ts";

/** Overview, one screen: skeletons until its reads answer, a state when there are no figures, else its content. */
export function OverviewPage() {
  const t = useT();
  const navigate = useNavigate();
  const { account } = useSearch({ strict: false });
  const { list, selected, accountIds, loaded } = useSelectedAccounts();
  const { overview, view, today, unsorted } = useToday(account, accountIds, loaded);
  const scope =
    list.find((item) => item.id === selected)?.displayName ??
    t("overview.accounts", { count: accountIds.length });

  return (
    <main className={cn(PAGE_MAIN_CLASS, "@container")}>
      <PageHeading title={t("overview.title")} />
      {(view === "loading" || (view === "content" && today === undefined)) && (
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
      {today !== undefined && overview.data !== undefined && (
        <OverviewContent
          today={today}
          data={overview.data}
          account={account}
          accountIds={accountIds}
          loaded={loaded}
          unsorted={unsorted}
          scope={scope}
        />
      )}
    </main>
  );
}
