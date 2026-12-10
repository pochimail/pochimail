import { useScanStatus } from "#renderer/lib/scan-status.tsx";
import { useTypeCounts, useUnclassified } from "#renderer/lib/use-type-counts.ts";
import { overviewView } from "./overview-state.ts";
import { todayPlan } from "./plan-view.ts";
import { useOverviewQuery, useStartedQuery } from "./use-overview-queries.ts";

/**
 * The Overview's reads put together: its figures, which view they call for, and Pochi's line and plan once every read
 * it needs has answered. What is still unsorted and the type counts are the sidebar's own reads.
 */
export function useToday(
  account: string | undefined,
  accountIds: readonly string[],
  loaded: boolean,
) {
  const overview = useOverviewQuery(account);
  const started = useStartedQuery(account);
  const counts = useTypeCounts(accountIds, loaded);
  const unclassified = useUnclassified(accountIds, loaded);
  const scan = useScanStatus(accountIds);
  const data = overview.data;
  const view = overviewView(data, overview.isError, accountIds.length > 0);
  // A failed read must not claim "nothing has changed yet" or "still sorting": the first falls back to the returning
  // view, the second to nothing left to sort, and a failed count to the stored mail.
  const returning = started.isError ? true : started.data;
  const unsorted = unclassified.isError ? 0 : unclassified.data;
  const typed = counts.data && Object.values(counts.data).reduce((sum, count) => sum + count, 0);
  const sorted = counts.isError ? data?.scanned : typed;
  const today =
    view !== "content" ||
    data === undefined ||
    returning === undefined ||
    unsorted === undefined ||
    sorted === undefined
      ? undefined
      : todayPlan(data, {
          returning,
          scanning: scan.active,
          read: scan.processed,
          unsorted,
          sorted,
        });
  return { overview, view, today, unsorted: unsorted ?? 0 };
}
