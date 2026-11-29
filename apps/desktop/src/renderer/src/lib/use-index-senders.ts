import { type QueryClient, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import type { RpcClient } from "#shared/ipc/client.ts";
import { useWorkerClient } from "./worker-context.tsx";

/** Learns the domains of one account's senders, a batch at a time until none is left; how many it learned. */
async function indexAccount(client: RpcClient, accountId: string, stopped: () => boolean) {
  let learned = 0;
  for (;;) {
    const { indexed } = await client
      .call("review.indexSenders", { accountId })
      .catch(() => ({ indexed: 0 }));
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
}

/**
 * Asks the worker to learn the domain of senders that have none, then refreshes `refresh` so rows of one company
 * merge. Runs once per list shown; the lists answer from the store meanwhile (ADR 0014 addendum).
 */
export function useIndexSenders(accountIds: readonly string[], refresh: readonly unknown[]): void {
  const client = useWorkerClient();
  const queryClient = useQueryClient();
  const accounts = accountIds.join("|");
  // biome-ignore lint/correctness/useExhaustiveDependencies: `accounts` stands for `accountIds`; `refresh` is a stable key.
  useEffect(() => {
    let cancelled = false;
    void indexAll(
      client,
      queryClient,
      accounts === "" ? [] : accounts.split("|"),
      refresh,
      () => cancelled,
    );
    return () => {
      cancelled = true;
    };
  }, [accounts]);
}
