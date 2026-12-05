import {
  type QueryClient,
  type UseQueryResult,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import type { RpcClient } from "#shared/ipc/client.ts";
import { useWorkerClient } from "./worker-context.tsx";

/** Learns the domains of one account's senders, a batch at a time until none is left; how many it learned. */
async function indexAccount(client: RpcClient, accountId: string, stopped: () => boolean) {
  let learned = 0;
  for (;;) {
    const { indexed } = await client.call("review.indexSenders", { accountId });
    if (stopped() || indexed === 0) return learned;
    learned += indexed;
  }
}

async function indexAll(
  client: RpcClient,
  queryClient: QueryClient,
  accounts: readonly string[],
  refresh: readonly unknown[],
  stopped: () => boolean,
) {
  let learned = 0;
  for (const accountId of accounts) learned += await indexAccount(client, accountId, stopped);
  if (!stopped() && learned > 0) await queryClient.invalidateQueries({ queryKey: refresh });
  return learned;
}

/**
 * Asks the worker to learn the domain of senders that have none, then refreshes `refresh` so rows of one company
 * merge. Runs once per list shown; the lists answer from the store meanwhile (ADR 0014 addendum). A failure stays in
 * the query's state and the lists keep what they have. Its data is how many senders the last run learned a domain for:
 * a run that learned any has re-keyed rows (`s:` becomes `d:`), and it settles only once `refresh` was read again.
 */
export function useIndexSenders(
  accountIds: readonly string[],
  refresh: readonly unknown[],
): UseQueryResult<number> {
  const client = useWorkerClient();
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: ["senders", "index", accountIds],
    queryFn: ({ signal }) =>
      indexAll(client, queryClient, accountIds, refresh, () => signal.aborted),
    enabled: accountIds.length > 0,
    staleTime: 0,
  });
}
