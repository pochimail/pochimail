import { Button } from "@pochimail/ui/components/button";
import { EmptyState, EmptyStateTitle } from "@pochimail/ui/components/empty-state";
import { Skeleton } from "@pochimail/ui/components/skeleton";
import { useLocale, useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useInfiniteQuery } from "@tanstack/react-query";
import { useState } from "react";
import { LinkRow } from "./link-row.tsx";
import { LoadMore } from "./load-more.tsx";
import { dayLabel } from "./month-label.ts";
import { PanelHead } from "./panel-head.tsx";
import { senderMailQuery } from "./query/account-queries.ts";
import { useOpenEmail } from "./use-open-email.ts";
import { useSelectedAccounts } from "./use-selected-accounts.ts";
import { useWorkerClient } from "./worker-context.tsx";

/** A company's emails, read from the mail provider while the panel is open. */
export function SenderMailList({
  domain,
  accountIds,
  backTo,
  onBack,
}: {
  readonly domain: string;
  readonly accountIds: readonly string[];
  readonly backTo: string;
  readonly onBack: () => void;
}) {
  const t = useT();
  const locale = useLocale();
  const openEmail = useOpenEmail();
  const { list } = useSelectedAccounts();
  const pages = useInfiniteQuery(senderMailQuery(useWorkerClient(), domain, accountIds));
  const loaded = pages.data?.pages ?? [];
  // A later page can hold newer mail: the accounts are read in turn.
  const emails = loaded
    .flatMap((page) => page.emails)
    .sort((a, b) => b.receivedAt.localeCompare(a.receivedAt));
  const [shown, setShown] = useState((): number | undefined => undefined);
  const fresh = new Set(shown === undefined ? [] : loaded.slice(shown).flatMap((p) => p.emails));
  const added = emails.findIndex((email) => fresh.has(email));
  const more = () => {
    setShown(loaded.length);
    void pages.fetchNextPage();
  };
  const problem = (retry: () => void) => (
    <p role="alert" className="m-0 flex flex-wrap items-center gap-3 text-ui">
      {t("email.all.error")}
      <Button variant="secondary" size="sm" onClick={retry}>
        {t("overview.retry")}
      </Button>
    </p>
  );
  const body = () => {
    if (pages.isPending) return <Skeleton aria-hidden className="h-48 shrink-0" />;
    if (pages.isError && emails.length === 0) return problem(() => void pages.refetch());
    if (emails.length === 0 && !pages.hasNextPage)
      return (
        <EmptyState size="panel" object="tray">
          <EmptyStateTitle>{t("email.all.empty")}</EmptyStateTitle>
        </EmptyState>
      );
    return (
      <>
        <ul className="m-0 list-none divide-y border-y p-0">
          {emails.map((email, index) => {
            const account = list.find(({ id }) => id === email.accountId)?.displayName;
            const day = dayLabel(email.receivedAt, locale);
            return (
              <LinkRow
                key={`${email.accountId} ${email.messageId}`}
                title={email.subject || t("email.noSubject")}
                line={
                  accountIds.length > 1 && account !== undefined
                    ? [day, account].join(t("list.separator"))
                    : day
                }
                email={openEmail(email.accountId, email.messageId)}
                focused={index === added}
              />
            );
          })}
        </ul>
        {pages.isFetchNextPageError ? (
          problem(more)
        ) : (
          <LoadMore pages={pages} variant="ghost" onClick={more}>
            {t("review.list.more")}
          </LoadMore>
        )}
      </>
    );
  };
  return (
    <>
      <PanelHead title={domain} back={{ label: backTo, onBack }} />
      {body()}
    </>
  );
}
