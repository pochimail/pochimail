import { useQuery } from "@tanstack/react-query";
import { queryKeys } from "#renderer/lib/query/keys.ts";
import { useWorkerClient } from "#renderer/lib/worker-context.tsx";

const scopeInput = (accountId: string | undefined): { accountId?: string } =>
  accountId === undefined ? {} : { accountId };

export function useOverviewQuery(accountId: string | undefined) {
  const client = useWorkerClient();
  return useQuery({
    queryKey: queryKeys.overview(accountId),
    queryFn: () => client.call("overview.get", scopeInput(accountId)),
  });
}

export function useMailboxQuery(accountId: string | undefined) {
  const client = useWorkerClient();
  return useQuery({
    queryKey: queryKeys.overviewMailbox(accountId),
    queryFn: () => client.call("overview.mailbox", scopeInput(accountId)),
  });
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
  const client = useWorkerClient();
  return useQuery({
    queryKey: queryKeys.activityStarted(accountId),
    queryFn: () =>
      client.call("activity.started", accountId === undefined ? {} : { accountIds: [accountId] }),
    select: (answer) => answer.started,
  });
}
