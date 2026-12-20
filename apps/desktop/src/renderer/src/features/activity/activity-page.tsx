import { Button } from "@pochimail/ui/components/button";
import { EmptyState } from "@pochimail/ui/components/empty-state";
import { Masthead, MastheadTitle } from "@pochimail/ui/components/masthead";
import { PillRadioGroup, PillRadioGroupItem } from "@pochimail/ui/components/pill-radio-group";
import { Skeleton } from "@pochimail/ui/components/skeleton";
import { toast } from "@pochimail/ui/components/sonner";
import { useLocale, useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { useState } from "react";
import { type ActivityShow, activityQuery } from "#renderer/lib/query/activity-query.ts";
import { SECTION_TITLE_CLASS } from "#renderer/lib/screen-heading.tsx";
import { useWorkerClient } from "#renderer/lib/worker-context.tsx";
import type { InputOf } from "#shared/ipc/contract.ts";
import { ActivityEmpty } from "./activity-empty.tsx";
import { type ActivityEntry, ActivityRow, UndoingRow } from "./activity-row.tsx";
import { ActivitySummary } from "./activity-summary.tsx";

const dayKey = (iso: string) => new Date(iso).toDateString();

const SHOWS = ["all", "undo", "look"] as const;
const isShow = (value: string): value is ActivityShow => value === "undo" || value === "look";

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
  const list = useInfiniteQuery({
    ...activityQuery(client, account, show),
    placeholderData: (previous) => previous,
  });
  const undoTarget = (entry: ActivityEntry): InputOf<"cleanup.undo"> =>
    entry.batchId === undefined
      ? { actionId: entry.actionId }
      : { batchId: entry.batchId, ...scope };
  const undo = useMutation({
    mutationFn: (entry: ActivityEntry) => client.call("cleanup.undo", undoTarget(entry)),
    onSuccess: (result, entry) => {
      if (result.failed > 0) toast.error(t("activity.undoFailed"));
      else if (result.undone > 0) toast(t("activity.putBack", { count: entry.changedCount }));
    },
    onError: () => toast.error(t("activity.undoFailed")),
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ["activity"] });
      void queryClient.invalidateQueries({ queryKey: ["overview"] });
    },
  });

  const entries: ActivityEntry[] = list.data?.pages.flatMap((page) => page.entries) ?? [];
  const firstPage = list.data?.pages[0];
  const timeFormat = new Intl.DateTimeFormat(locale, { timeStyle: "short" });
  const dateFormat = new Intl.DateTimeFormat(locale, { dateStyle: "long" });
  const today = new Date();
  const yesterday = new Date(today.getTime() - 86_400_000);
  const labelOf = (iso: string) => {
    if (dayKey(iso) === today.toDateString()) return t("activity.today");
    if (dayKey(iso) === yesterday.toDateString()) return t("activity.yesterday");
    return dateFormat.format(new Date(iso));
  };
  const dayKeys = [...new Set(entries.map((entry) => dayKey(entry.at)))];
  const nothingYet = firstPage !== undefined && entries.length === 0 && show === undefined;
  const retry = { label: t("overview.retry"), onClick: () => void list.refetch() };

  return (
    <main className="@container flex w-full flex-col">
      <Masthead u="activity">
        <MastheadTitle>{t("activity.title")}</MastheadTitle>
        <p className="m-0 mt-1 text-ui break-words text-muted-foreground">
          {t("activity.subtitle")}
        </p>
      </Masthead>
      <div className="flex min-w-0 flex-col gap-8 px-5 pt-6 pb-16 @tablet:px-10">
        {list.isPending && (
          <div role="status" aria-label={t("activity.loading")} className="flex flex-col gap-8">
            <Skeleton className="h-24 w-full max-w-88" />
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
            <PillRadioGroup
              aria-label={t("activity.filter.label")}
              value={show ?? "all"}
              onValueChange={(value) => setShow(isShow(value) ? value : undefined)}
            >
              {SHOWS.map((value) => (
                <PillRadioGroupItem key={value} value={value}>
                  {value === "all"
                    ? t("activity.filter.all")
                    : t(`activity.filter.${value}`, { count: firstPage.counts[value] })}
                </PillRadioGroupItem>
              ))}
            </PillRadioGroup>
            {entries.length === 0 ? (
              <p role="status" className="m-0 text-ui text-muted-foreground">
                {t("activity.filter.empty")}
              </p>
            ) : null}
            {dayKeys.map((day, index) => {
              const rows = entries.filter((entry) => dayKey(entry.at) === day);
              const first = rows[0];
              return (
                <section key={day} className="flex min-w-0 flex-col gap-2">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
                    <h2 className={SECTION_TITLE_CLASS}>{first ? labelOf(first.at) : day}</h2>
                    {index === 0 && (
                      <p className="m-0 max-w-prose text-caption text-muted-foreground">
                        {t("activity.intro")}
                      </p>
                    )}
                  </div>
                  <ul className="m-0 flex list-none flex-col border-t p-0">
                    {rows.map((entry) => {
                      const time = timeFormat.format(new Date(entry.at));
                      return undo.isPending && undo.variables.actionId === entry.actionId ? (
                        <UndoingRow key={entry.actionId} entry={entry} time={time} />
                      ) : (
                        <ActivityRow
                          key={entry.actionId}
                          entry={entry}
                          time={time}
                          busy={undo.isPending}
                          onUndo={() => undo.mutate(entry)}
                        />
                      );
                    })}
                  </ul>
                </section>
              );
            })}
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
      </div>
    </main>
  );
}
