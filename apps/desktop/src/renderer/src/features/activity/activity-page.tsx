import { Button } from "@pochimail/ui/components/button";
import { EmptyState } from "@pochimail/ui/components/empty-state";
import { Masthead, MastheadTitle } from "@pochimail/ui/components/masthead";
import { Skeleton } from "@pochimail/ui/components/skeleton";
import { toast } from "@pochimail/ui/components/sonner";
import { useLocale, useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { useState } from "react";
import { PageBody } from "#renderer/lib/page-body.tsx";
import {
  type ActivityShow,
  activityQuery,
  activityStartedQuery,
} from "#renderer/lib/query/activity-query.ts";
import { queryRoots } from "#renderer/lib/query/keys.ts";
import { MOVE_KEY, useMoving } from "#renderer/lib/query/review-queries.ts";
import { SECTION_TITLE_CLASS } from "#renderer/lib/screen-heading.tsx";
import { useWorkerClient } from "#renderer/lib/worker-context.tsx";
import type { InputOf } from "#shared/ipc/contract.ts";
import { dayGroupHeading, groupByDay, rowWhen } from "./activity-days.ts";
import { ActivityEmpty } from "./activity-empty.tsx";
import { ActivityFilters } from "./activity-filters.tsx";
import { type ActivityEntry, ActivityRow, UndoingRow } from "./activity-row.tsx";
import { ActivitySummary } from "./activity-summary.tsx";

function RowsLoading() {
  return (
    <div aria-hidden="true" className="flex flex-col border-t">
      {[0, 1, 2].map((row) => (
        <div key={row} className="flex items-center gap-4 border-b py-3">
          <Skeleton className="size-9 shrink-0" />
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <Skeleton className="h-4 w-3/5" />
            <Skeleton className="h-3 w-2/5" />
          </div>
          <Skeleton className="h-8 w-20 shrink-0" />
        </div>
      ))}
    </div>
  );
}

export function ActivityPage() {
  const t = useT();
  const locale = useLocale();
  const navigate = useNavigate();
  const client = useWorkerClient();
  const queryClient = useQueryClient();
  const { account } = useSearch({ strict: false });
  const [show, setShow] = useState<ActivityShow | undefined>(undefined);
  const scope = account === undefined ? {} : { accountIds: [account] };
  const started = useQuery(activityStartedQuery(client, account));
  const list = useInfiniteQuery({
    ...activityQuery(client, account, show),
    placeholderData: (previous) => previous,
  });
  const undoTarget = (entry: ActivityEntry): InputOf<"cleanup.undo"> =>
    entry.batchId === undefined
      ? { actionId: entry.actionId }
      : { batchId: entry.batchId, ...scope };
  const moving = useMoving();
  const undo = useMutation({
    mutationKey: MOVE_KEY,
    mutationFn: (entry: ActivityEntry) => client.call("cleanup.undo", undoTarget(entry)),
    onSuccess: (result, entry) => {
      if (result.failed > 0) toast.error(t("activity.undoFailed"));
      else if (result.undone > 0) {
        const key = entry.unsubscribed > 0 ? "activity.putBack.unsubscribed" : "activity.putBack";
        toast(t(key, { count: entry.changedCount }));
      }
    },
    onError: () => toast.error(t("activity.undoFailed")),
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: queryRoots.activity });
      void queryClient.invalidateQueries({ queryKey: queryRoots.overview });
    },
  });

  const entries: ActivityEntry[] = list.data?.pages.flatMap((page) => page.entries) ?? [];
  const firstPage = list.data?.pages[0];
  const nothingYet =
    show === undefined &&
    (firstPage === undefined ? started.data === false && !list.isError : entries.length === 0);
  const retry = { label: t("overview.retry"), onClick: () => void list.refetch() };

  return (
    <main className="@container flex w-full flex-col">
      <Masthead u="activity">
        <MastheadTitle>{t("activity.title")}</MastheadTitle>
      </Masthead>
      <PageBody page="activity">
        {list.isPending && !nothingYet && (
          <div role="status" aria-label={t("activity.loading")} className="flex flex-col gap-6">
            <Skeleton className="h-48" />
            <RowsLoading />
          </div>
        )}
        {list.isError && firstPage === undefined && (
          <EmptyState
            role="alert"
            object="ledger"
            title={t("activity.error.title")}
            action={retry}
          />
        )}
        {nothingYet && <ActivityEmpty onPlan={() => void navigate({ to: "/overview" })} t={t} />}
        {firstPage !== undefined && !nothingYet && (
          <>
            {list.isError && (
              <EmptyState
                role="alert"
                size="panel"
                object="ledger"
                title={t("activity.error.stale")}
                action={retry}
              />
            )}
            <ActivitySummary days={firstPage.days} locale={locale} t={t} />
            <ActivityFilters
              counts={firstPage.counts}
              show={show}
              onShow={setShow}
              locale={locale}
              t={t}
            />
            {entries.length === 0 ? (
              <p role="status" className="m-0 text-ui text-muted-foreground">
                {t("activity.filter.empty")}
              </p>
            ) : null}
            {groupByDay(entries, new Date()).map(({ key, group, rows }, index) => (
              <section key={key} className="flex min-w-0 flex-col gap-2">
                <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
                  <h2 className={SECTION_TITLE_CLASS}>{dayGroupHeading(group, locale, t)}</h2>
                  {index === 0 && (
                    <p className="m-0 max-w-prose text-caption text-muted-foreground">
                      {t("activity.intro")}
                    </p>
                  )}
                </div>
                <ul className="m-0 flex list-none flex-col border-t p-0">
                  {rows.map((entry) => {
                    const time = rowWhen(new Date(entry.at), group, locale);
                    return undo.isPending && undo.variables.actionId === entry.actionId ? (
                      <UndoingRow key={entry.actionId} entry={entry} time={time} />
                    ) : (
                      <ActivityRow
                        key={entry.actionId}
                        entry={entry}
                        time={time}
                        busy={moving}
                        onUndo={() => undo.mutate(entry)}
                      />
                    );
                  })}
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
    </main>
  );
}
