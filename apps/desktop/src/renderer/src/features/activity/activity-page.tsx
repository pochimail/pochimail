import { Button } from "@pochimail/ui/components/button";
import { EmptyState } from "@pochimail/ui/components/empty-state";
import { PillRadioGroup, PillRadioGroupItem } from "@pochimail/ui/components/pill-radio-group";
import { Skeleton } from "@pochimail/ui/components/skeleton";
import { toast } from "@pochimail/ui/components/sonner";
import { useLocale, useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { cn } from "@pochimail/ui/lib/utils";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { useState } from "react";
import { queryKeys } from "#renderer/lib/query/keys.ts";
import {
  PAGE_MAIN_CLASS,
  PageHeading,
  SECTION_TITLE_CLASS,
} from "#renderer/lib/screen-heading.tsx";
import { useWorkerClient } from "#renderer/lib/worker-context.tsx";
import type { InputOf } from "#shared/ipc/contract.ts";
import { ActivityDays } from "./activity-days.tsx";
import { type ActivityEntry, ActivityRow } from "./activity-row.tsx";

const dayKey = (iso: string) => new Date(iso).toDateString();

type Show = NonNullable<InputOf<"activity.list">["show"]>;
const SHOWS = ["all", "undo", "look"] as const;
const isShow = (value: string): value is Show => value === "undo" || value === "look";

/**
 * The action log as the person reads it: newest first, one row per confirmation across accounts, with its Undo,
 * the last 30 days as bars and two filters. The list refreshes when the worker reports an applied, failed or undone action.
 */
export function ActivityPage() {
  const t = useT();
  const locale = useLocale();
  const navigate = useNavigate();
  const client = useWorkerClient();
  const queryClient = useQueryClient();
  const { account } = useSearch({ strict: false });
  const [show, setShow] = useState<Show | undefined>(undefined);
  const scope = account === undefined ? {} : { accountIds: [account] };
  const list = useInfiniteQuery({
    queryKey: queryKeys.activity(account, show),
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) =>
      client.call("activity.list", {
        ...scope,
        ...(show === undefined ? {} : { show }),
        ...(pageParam === undefined ? {} : { cursor: pageParam }),
      }),
    getNextPageParam: (page) => page.nextCursor ?? undefined,
    // A filter change keeps the list on screen until its own answer arrives.
    placeholderData: (previous) => previous,
  });
  const days = useQuery({
    queryKey: queryKeys.activityDays(account),
    queryFn: () => client.call("activity.days", scope),
  });
  const undo = useMutation({
    mutationFn: (target: InputOf<"cleanup.undo">) => client.call("cleanup.undo", target),
    onError: () => toast.error(t("activity.undoFailed")),
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ["activity"] });
      void queryClient.invalidateQueries({ queryKey: ["overview"] });
    },
  });

  const entries: ActivityEntry[] = list.data?.pages.flatMap((page) => page.entries) ?? [];
  const counts = list.data?.pages[0]?.counts;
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
  // A batch is undone only on the accounts the screen shows, so Undo puts back what the row counts.
  const undoTarget = (entry: ActivityEntry): InputOf<"cleanup.undo"> =>
    entry.batchId === undefined
      ? { actionId: entry.actionId }
      : { batchId: entry.batchId, ...scope };
  const nothingYet = list.isSuccess && entries.length === 0 && show === undefined;

  return (
    <main className={cn(PAGE_MAIN_CLASS, "@container")}>
      <PageHeading title={t("activity.title")} note={t("activity.subtitle")} />
      {list.isPending && (
        <div role="status" aria-label={t("activity.loading")} className="flex flex-col gap-3">
          <Skeleton className="h-16" />
          <Skeleton className="h-16" />
        </div>
      )}
      {list.isError && (
        <EmptyState
          title={t("activity.error.title")}
          action={{ label: t("overview.retry"), onClick: () => void list.refetch() }}
        />
      )}
      {nothingYet && (
        <EmptyState
          className="mt-4"
          role="status"
          pose="happy"
          title={t("state.emptyActivity.title")}
          description={t("state.emptyActivity.body")}
          action={{
            label: t("action.backToOverview"),
            onClick: () => void navigate({ to: "/overview" }),
          }}
        />
      )}
      {list.isSuccess && !nothingYet && (
        <div className="flex flex-col gap-6">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <PillRadioGroup
              aria-label={t("activity.filter.label")}
              value={show ?? "all"}
              onValueChange={(value) => setShow(isShow(value) ? value : undefined)}
            >
              {SHOWS.map((value) => (
                <PillRadioGroupItem key={value} value={value}>
                  {value === "all"
                    ? t("activity.filter.all")
                    : t(`activity.filter.${value}`, { count: counts?.[value] ?? 0 })}
                </PillRadioGroupItem>
              ))}
            </PillRadioGroup>
            {days.data === undefined ? null : <ActivityDays days={days.data.days} />}
          </div>
          <p className="m-0 max-w-prose text-ui leading-normal text-muted-foreground">
            {t("activity.intro")}
          </p>
          {entries.length === 0 ? (
            <p role="status" className="m-0 text-ui text-muted-foreground">
              {t("activity.filter.empty")}
            </p>
          ) : null}
          {dayKeys.map((day) => {
            const rows = entries.filter((entry) => dayKey(entry.at) === day);
            const first = rows[0];
            return (
              <section key={day} className="flex flex-col gap-1">
                <h2 className={SECTION_TITLE_CLASS}>{first ? labelOf(first.at) : day}</h2>
                <ul className="m-0 flex list-none flex-col border-t p-0">
                  {rows.map((entry) => (
                    <ActivityRow
                      key={entry.actionId}
                      entry={entry}
                      time={timeFormat.format(new Date(entry.at))}
                      busy={undo.isPending}
                      onUndo={() => undo.mutate(undoTarget(entry))}
                    />
                  ))}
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
        </div>
      )}
    </main>
  );
}
