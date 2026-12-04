import { EmptyState } from "@pochimail/ui/components/empty-state";
import { Skeleton } from "@pochimail/ui/components/skeleton";
import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";
import type { UserLocale } from "@pochimail/ui/i18n/messages.ts";
import { MailboxDashboard } from "./mailbox-dashboard.tsx";
import { accountRows, type MailboxData } from "./mailbox-view.ts";
import type { OverviewData } from "./overview-state.ts";

/** The dashboard, or what stands in for it while its figures load or when they could not be read. */
export function DashboardPanel({
  mailbox,
  failed,
  retry,
  overview,
  accounts,
  t,
  locale,
}: {
  readonly mailbox: MailboxData | undefined;
  readonly failed: boolean;
  readonly retry: () => void;
  readonly overview: OverviewData;
  readonly accounts: readonly { readonly id: string; readonly displayName: string }[];
  readonly t: T;
  readonly locale: UserLocale;
}) {
  return (
    <>
      {mailbox === undefined && failed && (
        <EmptyState
          title={t("overview.worker.unavailable")}
          action={{ label: t("overview.retry"), onClick: retry }}
        />
      )}
      {mailbox === undefined && !failed && (
        <div role="status" aria-label={t("overview.loading")} className="flex flex-col gap-3">
          <Skeleton className="h-16" />
          <Skeleton className="h-40" />
        </div>
      )}
      {mailbox !== undefined && (
        <MailboxDashboard
          overview={overview}
          mailbox={mailbox}
          accounts={accountRows(mailbox, accounts)}
          t={t}
          locale={locale}
        />
      )}
    </>
  );
}
