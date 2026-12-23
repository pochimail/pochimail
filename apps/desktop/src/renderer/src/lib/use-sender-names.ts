import { useQueries, useQueryClient } from "@tanstack/react-query";
import type { OutputOf } from "#shared/ipc/contract.ts";
import { SENDER_NAMES_MAX } from "#shared/ipc/review-contract.ts";
import { queryKeys } from "./query/keys.ts";
import { useWorkerClient } from "./worker-context.tsx";

interface SenderRef {
  readonly accountId: string;
  readonly messageId: string;
}

const nameKey = (accountId: string, messageId: string): string => `${accountId}|${messageId}`;
const NAMES_ROOT = queryKeys.senderNames("", [])[0];

function chunksOf(rows: readonly SenderRef[]): { accountId: string; messageIds: string[] }[] {
  const byAccount = new Map<string, string[]>();
  for (const row of rows)
    byAccount.set(row.accountId, [...(byAccount.get(row.accountId) ?? []), row.messageId]);
  return [...byAccount].flatMap(([accountId, ids]) =>
    Array.from({ length: Math.ceil(ids.length / SENDER_NAMES_MAX) }, (_, i) => ({
      accountId,
      messageIds: ids.slice(i * SENDER_NAMES_MAX, (i + 1) * SENDER_NAMES_MAX),
    })),
  );
}

export function useSenderNames(rows: readonly SenderRef[]): {
  readonly nameOf: (accountId: string, messageId: string) => string | undefined;
  readonly settled: boolean;
} {
  const client = useWorkerClient();
  const queryClient = useQueryClient();
  const names = new Map<string, string>();
  for (const [key, data] of queryClient.getQueriesData<OutputOf<"review.senderNames">>({
    queryKey: [NAMES_ROOT],
  })) {
    if (data?.status !== "ok") continue;
    for (const { messageId, name } of data.names)
      names.set(nameKey(String(key[1]), messageId), name);
  }
  const chunks = chunksOf(rows.filter((row) => !names.has(nameKey(row.accountId, row.messageId))));
  const results = useQueries({
    queries: chunks.map(({ accountId, messageIds }) => ({
      queryKey: queryKeys.senderNames(accountId, messageIds),
      queryFn: () => client.call("review.senderNames", { accountId, messageIds }),
      staleTime: Number.POSITIVE_INFINITY,
      gcTime: Number.POSITIVE_INFINITY,
      retry: false,
    })),
  });
  results.forEach((result, i) => {
    if (result.data?.status !== "ok") return;
    for (const { messageId, name } of result.data.names)
      names.set(nameKey(chunks[i]?.accountId ?? "", messageId), name);
  });
  return {
    nameOf: (accountId, messageId) => names.get(nameKey(accountId, messageId)),
    settled: results.every((result) => !result.isPending),
  };
}
