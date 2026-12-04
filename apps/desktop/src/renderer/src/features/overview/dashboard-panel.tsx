import { EmptyState } from "@pochimail/ui/components/empty-state";
import { Skeleton } from "@pochimail/ui/components/skeleton";
import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";
import type { UserLocale } from "@pochimail/ui/i18n/messages.ts";
import { MailboxDashboard } from "./mailbox-dashboard.tsx";
import { accountRows } from "./mailbox-view.ts";
import type { OverviewData } from "./overview-state.ts";
import { useMailboxQuery } from "./use-overview-queries.ts";

/** Reads the dashboard's figures when it is on screen: skeletons, an error with retry, or the dashboard. */
export function DashboardPanel({
  account,
  overview,
  accounts,
  t,
  locale,
}: {
  readonly account: string | undefined;
  readonly overview: OverviewData;
  readonly accounts: readonly { readonly id: string; readonly displayName: string }[];
  readonly t: T;
  readonly locale: UserLocale;
}) {
  const mailbox = useMailboxQuery(account);
  if (mailbox.isError)
    return (
      <EmptyState
        title={t("overview.worker.unavailable")}
        action={{ label: t("overview.retry"), onClick: () => void mailbox.refetch() }}
      />
    );
  if (mailbox.data === undefined)
    return (
      <div role="status" aria-label={t("overview.loading")} className="flex flex-col gap-3">
        <Skeleton className="h-16" />
        <Skeleton className="h-40" />
      </div>
    );
  return (
    <MailboxDashboard
      overview={overview}
      mailbox={mailbox.data}
      accounts={accountRows(mailbox.data, accounts)}
      t={t}
      locale={locale}
    />
  );
}
