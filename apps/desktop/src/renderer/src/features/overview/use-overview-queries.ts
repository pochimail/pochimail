import { useQuery } from "@tanstack/react-query";
import { queryKeys } from "../../lib/query/keys.ts";
import { useWorkerClient } from "../../lib/worker-context.tsx";

/** The route's account scopes every read; no account means All accounts. */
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

/** One log entry is enough to know Pochi has acted; the first-time view ends with it. */
export function useActivityQuery(accountId: string | undefined) {
  const client = useWorkerClient();
  return useQuery({
    queryKey: queryKeys.hasActivity(accountId),
    queryFn: () =>
      client.call("activity.list", {
        limit: 1,
        ...(accountId === undefined ? {} : { accountIds: [accountId] }),
      }),
    select: (page) => page.entries.length > 0,
  });
}
