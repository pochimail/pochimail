import type { QueryClient } from "@tanstack/react-query";
import type { RpcClient } from "#shared/ipc/client.ts";
import { queryKeys, queryRoots } from "./query/keys.ts";

export const SENDER_FILL = ["senders", "fill"] as const;

const holds = new WeakMap<QueryClient, { count: number; waiting: Set<string> }>();
const holdOf = (queryClient: QueryClient) => {
  const found = holds.get(queryClient) ?? { count: 0, waiting: new Set<string>() };
  holds.set(queryClient, found);
  return found;
};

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
      for (const queryKey of [queryRoots.review, queryKeys.documents()])
        await queryClient.invalidateQueries({ queryKey });
  }
}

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
