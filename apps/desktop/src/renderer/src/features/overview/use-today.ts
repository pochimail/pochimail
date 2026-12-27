import { movesOf } from "#renderer/lib/moves.ts";
import { useScanStatus } from "#renderer/lib/scan-status.tsx";
import { useSectionTotals } from "#renderer/lib/use-cleanup-moves.ts";
import { useChecking } from "#renderer/lib/use-start-scan.ts";
import { useTypeCounts, useUnclassified } from "#renderer/lib/use-type-counts.ts";
import { overviewView } from "./overview-state.ts";
import { todayPlan } from "./plan-view.ts";
import { useOverviewQuery, useStartedQuery } from "./use-overview-queries.ts";

export function useToday(
  account: string | undefined,
  accountIds: readonly string[],
  loaded: boolean,
  alongside: boolean,
  stopped: boolean,
) {
  const overview = useOverviewQuery(account);
  const started = useStartedQuery(account);
  const counts = useTypeCounts(accountIds, loaded);
  const unclassified = useUnclassified(accountIds, loaded);
  const scan = useScanStatus(accountIds);
  const busy = useChecking() || scan.active;
  const totals = useSectionTotals(accountIds);
  const moves = totals.sections && movesOf(totals.sections);
  const data = overview.data;
  const loadedView = overviewView(data, overview.isError, accountIds.length > 0, {
    known: scan.known,
    busy,
    stopped,
  });
  const view = loadedView === "content" && totals.failed ? "error" : loadedView;
  const returning = started.isError ? true : started.data;
  const unsorted = unclassified.isError ? 0 : unclassified.data;
  const typed = counts.data && Object.values(counts.data).reduce((sum, count) => sum + count, 0);
  const sorted = counts.isError ? data?.scanned : typed;
  const today =
    view !== "content" ||
    data === undefined ||
    returning === undefined ||
    moves === undefined ||
    unsorted === undefined ||
    sorted === undefined
      ? undefined
      : todayPlan(data, moves, {
          returning,
          scanning: busy && !alongside,
          queued: scan.queued,
          read: scan.processed,
          unsorted: alongside ? 0 : unsorted,
        });
  const retry = () => {
    totals.retry();
    void overview.refetch();
  };
  return { overview, view, today, moves: moves ?? [], retry, sorted: sorted ?? 0, scan };
}
