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
import { LoadMore } from "#renderer/lib/load-more.tsx";
import { PageBody } from "#renderer/lib/page-body.tsx";
import { PageSay } from "#renderer/lib/page-say.tsx";
import {
  failedRead,
  type PageState,
  useInterruption,
  withInterruption,
} from "#renderer/lib/page-state.ts";
import {
  type ActivityShow,
  activityQuery,
  activityStartedQuery,
} from "#renderer/lib/query/activity-query.ts";
import { SectionTitle } from "#renderer/lib/screen-heading.tsx";
import { UnreadState } from "#renderer/lib/unread-state.tsx";
import { useSelectedAccounts } from "#renderer/lib/use-selected-accounts.ts";
import { senderLabel, useSenderNames } from "#renderer/lib/use-sender-names.ts";
import { useWorkerClient } from "#renderer/lib/worker-context.tsx";
import { dayGroupHeading, groupByDay } from "./activity-days.ts";
import { ActivityEmpty } from "./activity-empty.tsx";
import { ActivityRow, RowEnd, UndoingRow } from "./activity-row.tsx";
import { ActivitySenders } from "./activity-senders.tsx";
import { ActivitySheet, SheetNotes } from "./activity-sheet.tsx";
import { ActivityTiles } from "./activity-tiles.tsx";
import { type ActivityEntry, isUnmoved, type Log, logOf } from "./activity-words.ts";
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
  const names = useSenderNames(entries.flatMap((entry) => entry.senders.first));
  return ({ senders }: ActivityEntry): string => {
    const shown = senders.first.map((sender) => senderLabel(sender, names, t));
    const more = senders.total - shown.length;
    return `${shown.join(t("list.separator"))}${more > 0 ? ` +${more}` : ""}`;
  };
}

/** The banner: a failed read first, else the log's own state. The log is local: nothing blocks it. */
function useActivitySay(log: Log, retry: () => void): PageState | undefined {
  const t = useT();
  const navigate = useNavigate();
  const interrupted = useInterruption(useSelectedAccounts().accountIds);
  if (log === "failed") return failedRead(t("activity.error.title"), retry, t);
  const own: Partial<Record<Log, PageState>> = {
    loading: { pose: "thinking", title: t("activity.loading") },
    empty: {
      pose: "sleepy",
      title: t("state.emptyActivity.title"),
      action: { label: t("activity.empty.plan"), run: () => void navigate({ to: "/overview" }) },
    },
  };
  return withInterruption(own[log], interrupted && { ...interrupted, blocks: false });
}

/** What is listed may be old: the last read failed. */
function StaleRead({ onRetry }: { readonly onRetry: () => void }) {
  const t = useT();
  return (
    <EmptyState role="alert" size="panel" object="ledger">
      <EmptyStateTitle>{t("activity.error.stale")}</EmptyStateTitle>
      <EmptyStateActions>
        <Button variant="link" size="inline" onClick={onRetry}>
          {t("overview.retry")}
        </Button>
      </EmptyStateActions>
    </EmptyState>
  );
}

/** The opened row's sheet; it closes itself once its Undo has put everything back. */
function OpenedEntry({
  entry,
  account,
  undo,
  onClose,
}: {
  readonly entry: ActivityEntry;
  readonly account: string | undefined;
  readonly undo: ReturnType<typeof useActivityUndo>;
  readonly onClose: () => void;
}) {
  return (
    <ActivitySheet entry={entry} onClose={onClose}>
      <SheetNotes entry={entry} />
      {isUnmoved(entry) ? null : (
        <ActivitySenders
          key={entry.actionId}
          entry={entry}
          account={account}
          disabled={undo.busy}
          undoingId={undo.undoingId}
          onUndo={(skipped) =>
            undo.run(
              { entry, skipped },
              { onSuccess: (result) => result.failed === 0 && onClose() },
            )
          }
        />
      )}
    </ActivitySheet>
  );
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
  const log: Log = nothingYet ? "empty" : logOf(list, list.data?.pages.length ?? 0);
  const says = useActivitySay(log, retry);
  return (
    <main className="@container flex w-full flex-col">
      <Masthead universe="activity">
        <MastheadTitle>{t("activity.title")}</MastheadTitle>
        {says !== undefined && <PageSay state={says} />}
      </Masthead>
      <PageBody page="activity">
        {log === "loading" && <Loading label={t("activity.loading")} />}
        {log === "failed" && <UnreadState object="ledger" />}
        {nothingYet && <ActivityEmpty />}
        {firstPage !== undefined && !nothingYet && (
          <>
            {list.isError && <StaleRead onRetry={retry} />}
            <ActivityTiles counts={firstPage.counts} show={show} onShow={showOnly} />
            <FollowedSenders account={account} />
            {entries.length === 0 ? (
              <p role="status" className="m-0 text-ui text-muted-foreground">
                {t("activity.filter.empty")}
              </p>
            ) : null}
            {groupByDay(entries, now).map(({ key, group, rows }) => (
              <section key={key} className="flex min-w-0 flex-col gap-1">
                <SectionTitle>{dayGroupHeading(group, locale, now, t)}</SectionTitle>
                <ul className="m-0 flex list-none flex-col p-0">
                  {rows.map((entry) =>
                    undo.undoingId === entry.actionId ? (
                      <UndoingRow key={entry.actionId} entry={entry} />
                    ) : (
                      <ActivityRow
                        key={entry.actionId}
                        entry={entry}
                        names={namesOf(entry)}
                        onOpen={() => openRow(entry.actionId)}
                      >
                        <RowEnd
                          entry={entry}
                          disabled={undo.busy}
                          onUndo={() => undo.run({ entry })}
                          onCancel={() => undo.cancel(entry)}
                        />
                      </ActivityRow>
                    ),
                  )}
                </ul>
              </section>
            ))}
            <LoadMore pages={list} variant="ghost">
              {t("activity.more")}
            </LoadMore>
          </>
        )}
      </PageBody>
      {opened === undefined ? null : (
        <OpenedEntry
          entry={opened}
          account={account}
          undo={undo}
          onClose={() => openRow(undefined)}
        />
      )}
    </main>
  );
}
