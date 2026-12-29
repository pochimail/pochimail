import { Button } from "@pochimail/ui/components/button";
import {
  EmptyState,
  EmptyStateActions,
  EmptyStateTitle,
} from "@pochimail/ui/components/empty-state";
import { Masthead, MastheadTitle } from "@pochimail/ui/components/masthead";
import { Skeleton } from "@pochimail/ui/components/skeleton";
import { useLocale, useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { PageBody } from "#renderer/lib/page-body.tsx";
import {
  type ActivityShow,
  activityQuery,
  activityStartedQuery,
} from "#renderer/lib/query/activity-query.ts";
import { SECTION_TITLE_CLASS } from "#renderer/lib/screen-heading.tsx";
import { useSenderNames } from "#renderer/lib/use-sender-names.ts";
import { useWorkerClient } from "#renderer/lib/worker-context.tsx";
import { dayGroupHeading, groupByDay } from "./activity-days.ts";
import { ActivityEmpty } from "./activity-empty.tsx";
import { ActivityRow, UndoingRow } from "./activity-row.tsx";
import { ActivitySheet } from "./activity-sheet.tsx";
import { ActivityTiles } from "./activity-tiles.tsx";
import type { ActivityEntry } from "./activity-words.ts";
import { FollowedSenders } from "./followed-senders.tsx";
import { useActivityUndo } from "./use-activity-undo.ts";

function Loading({ label }: { readonly label: string }) {
  return (
    <div role="status" aria-label={label} className="flex flex-col gap-6">
      <div className="grid grid-cols-3 gap-2.5">
        {[0, 1, 2].map((tile) => (
          <Skeleton key={tile} className="h-38 rounded-2xl @tablet:h-43" />
        ))}
      </div>
      <div className="flex flex-col gap-2">
        {[0, 1, 2].map((row) => (
          <Skeleton key={row} className="h-13" />
        ))}
      </div>
    </div>
  );
}

/** "First, Second +3": the biggest senders of a row. */
function useRowSenders(entries: readonly ActivityEntry[]) {
  const t = useT();
  const { nameOf, settled } = useSenderNames(entries.flatMap((entry) => entry.senders.first));
  return ({ senders }: ActivityEntry): string => {
    const names = senders.first.map(
      (sender) =>
        nameOf(sender.accountId, sender.messageId) ??
        (settled ? (sender.domain ?? t("review.row.unknownSender")) : "…"),
    );
    const more = senders.total - names.length;
    return `${names.join(t("list.separator"))}${more > 0 ? ` +${more}` : ""}`;
  };
}

export function ActivityPage() {
  const t = useT();
  const locale = useLocale();
  const navigate = useNavigate();
  const client = useWorkerClient();
  const { account, show, open } = useSearch({ strict: false });
  const started = useQuery(activityStartedQuery(client, account));
  const list = useInfiniteQuery({
    ...activityQuery(client, account, show),
    placeholderData: (previous) => previous,
  });
  const undo = useActivityUndo(account);

  const entries: ActivityEntry[] = list.data?.pages.flatMap((page) => page.entries) ?? [];
  const namesOf = useRowSenders(entries);
  const opened = entries.find((entry) => entry.actionId === open);
  const showOnly = (next: ActivityShow | undefined) =>
    void navigate({ to: ".", search: (prev) => ({ ...prev, show: next }), replace: true });
  const openRow = (actionId: string | undefined) =>
    void navigate({
      to: ".",
      search: (prev) => ({ ...prev, open: actionId }),
      replace: actionId === undefined,
    });
  const firstPage = list.data?.pages[0];
  const nothingYet =
    show === undefined &&
    (firstPage === undefined ? started.data === false && !list.isError : entries.length === 0);
  const now = new Date();
  const retry = () => void list.refetch();

  return (
    <main className="@container flex w-full flex-col">
      <Masthead u="activity">
        <MastheadTitle>{t("activity.title")}</MastheadTitle>
      </Masthead>
      <PageBody page="activity">
        {list.isPending && !nothingYet && <Loading label={t("activity.loading")} />}
        {list.isError && firstPage === undefined && (
          <EmptyState role="alert" object="ledger">
            <EmptyStateTitle>{t("activity.error.title")}</EmptyStateTitle>
            <EmptyStateActions>
              <Button onClick={retry}>{t("overview.retry")}</Button>
            </EmptyStateActions>
          </EmptyState>
        )}
        {nothingYet && <ActivityEmpty onPlan={() => void navigate({ to: "/overview" })} t={t} />}
        {firstPage !== undefined && !nothingYet && (
          <>
            {list.isError && (
              <EmptyState role="alert" size="panel" object="ledger">
                <EmptyStateTitle>{t("activity.error.stale")}</EmptyStateTitle>
                <EmptyStateActions>
                  <Button variant="link" size="inline" onClick={retry}>
                    {t("overview.retry")}
                  </Button>
                </EmptyStateActions>
              </EmptyState>
            )}
            <ActivityTiles counts={firstPage.counts} show={show} onShow={showOnly} />
            <FollowedSenders account={account} />
            {entries.length === 0 ? (
              <p role="status" className="m-0 text-ui text-muted-foreground">
                {t("activity.filter.empty")}
              </p>
            ) : null}
            {groupByDay(entries, now).map(({ key, group, rows }) => (
              <section key={key} className="flex min-w-0 flex-col gap-1">
                <h2 className={SECTION_TITLE_CLASS}>{dayGroupHeading(group, locale, now, t)}</h2>
                <ul className="m-0 flex list-none flex-col p-0">
                  {rows.map((entry) =>
                    undo.undoingId === entry.actionId ? (
                      <UndoingRow key={entry.actionId} entry={entry} />
                    ) : (
                      <ActivityRow
                        key={entry.actionId}
                        entry={entry}
                        names={namesOf(entry)}
                        busy={undo.busy}
                        onOpen={() => openRow(entry.actionId)}
                        onUndo={() => undo.run({ entry })}
                        onCancel={() => undo.cancel(entry)}
                      />
                    ),
                  )}
                </ul>
              </section>
            ))}
            {list.hasNextPage && (
              <Button
                variant="ghost"
                className="self-start"
                disabled={list.isFetchingNextPage}
                onClick={() => void list.fetchNextPage()}
              >
                {t("activity.more")}
              </Button>
            )}
          </>
        )}
      </PageBody>
      {opened === undefined ? null : (
        <ActivitySheet
          entry={opened}
          account={account}
          busy={undo.busy}
          undoing={undo.undoingId === opened.actionId}
          onUndo={(skipped) =>
            undo.run(
              { entry: opened, skipped },
              { onSuccess: (result) => result.failed === 0 && openRow(undefined) },
            )
          }
          onClose={() => openRow(undefined)}
        />
      )}
    </main>
  );
}
