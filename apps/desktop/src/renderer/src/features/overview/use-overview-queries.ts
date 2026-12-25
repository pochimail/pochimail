import { useQuery } from "@tanstack/react-query";
import { activityStartedQuery } from "#renderer/lib/query/activity-query.ts";
import { queryKeys } from "#renderer/lib/query/keys.ts";
import { overviewMailboxQuery, scopeInput } from "#renderer/lib/query/overview-queries.ts";
import { useWorkerClient } from "#renderer/lib/worker-context.tsx";
import { useWaitingSenders } from "./use-waiting-senders.ts";

export function useOverviewQuery(accountId: string | undefined) {
  const client = useWorkerClient();
  return useQuery({
    queryKey: queryKeys.overview(accountId),
    queryFn: () => client.call("overview.get", scopeInput(accountId)),
  });
}

export function useMailboxQuery(accountId: string | undefined) {
  const client = useWorkerClient();
  return useQuery(overviewMailboxQuery(client, accountId));
}

export function useWeekQuery(accountId: string | undefined, enabled: boolean) {
  const client = useWorkerClient();
  return useQuery({
    queryKey: queryKeys.overviewWeek(accountId),
    queryFn: () => client.call("overview.week", scopeInput(accountId)),
    enabled,
  });
}

export function useStartedQuery(accountId: string | undefined) {
  return useQuery(activityStartedQuery(useWorkerClient(), accountId));
}

export function useContentPending(
  account: string | undefined,
  accountIds: readonly string[],
  quiet: boolean,
  waiting: number,
) {
  const mailbox = useMailboxQuery(account);
  const week = useWeekQuery(account, quiet);
  const { pages } = useWaitingSenders("waiting", accountIds, waiting > 0);
  return [mailbox, week, pages].some(
    (read) => !read.isFetched && read.isLoading && read.failureCount === 0,
  );
}
