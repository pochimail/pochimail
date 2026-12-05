import type { QueryClient } from "@tanstack/react-query";
import type { RpcClient } from "#shared/ipc/client.ts";
import { queryKeys } from "./query/keys.ts";

/** The background fill, one query per account: fetching while a batch of domains is read and stored. */
export const SENDER_FILL = ["senders", "fill"] as const;

/** Per query client: how many open sections hold the fill, and the accounts it left for when they close. */
const holds = new WeakMap<QueryClient, { count: number; waiting: Set<string> }>();
const holdOf = (queryClient: QueryClient) => {
  const found = holds.get(queryClient) ?? { count: 0, waiting: new Set<string>() };
  holds.set(queryClient, found);
  return found;
};

/**
 * Learns the domains of one account's senders, a batch at a time, until none is left or a section holds the fill (the
 * account then waits for it). Whatever it learned refreshes the lists, even when a later batch fails, since the rows of
 * those senders have new keys (`s:` became `d:`).
 */
async function fillAccount(client: RpcClient, queryClient: QueryClient, accountId: string) {
  const hold = holdOf(queryClient);
  let learned = 0;
  try {
    while (hold.count === 0) {
      const { indexed } = await client.call("review.indexSenders", { accountId });
      if (indexed === 0) return learned;
      learned += indexed;
    }
    hold.waiting.add(accountId);
    return learned;
  } finally {
    if (learned > 0)
      for (const queryKey of [["review"], queryKeys.documents()])
        await queryClient.invalidateQueries({ queryKey });
  }
}

/**
 * Fills, in the background, the domains of the senders an account had before sync kept them (ADR 0014 addendum). A
 * failure stays in the query's state; the next scan tries again.
 */
export function fillSenders(client: RpcClient, queryClient: QueryClient, accountId: string) {
  const hold = holdOf(queryClient);
  if (hold.count > 0) {
    hold.waiting.add(accountId);
    return;
  }
  void queryClient.prefetchQuery({
    queryKey: [...SENDER_FILL, accountId],
    queryFn: () => fillAccount(client, queryClient, accountId),
    staleTime: 0,
  });
}

/**
 * Holds the fill while a cleanup section is open: no new batch starts, so no row changes key under its plan. Returns the
 * release; once the last section closes, the accounts left waiting are filled.
 */
export function holdSenderFill(client: RpcClient, queryClient: QueryClient): () => void {
  const hold = holdOf(queryClient);
  hold.count += 1;
  return () => {
    hold.count -= 1;
    if (hold.count > 0) return;
    const waiting = [...hold.waiting];
    hold.waiting.clear();
    for (const accountId of waiting) fillSenders(client, queryClient, accountId);
  };
}
