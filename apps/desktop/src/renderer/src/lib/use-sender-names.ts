import { useQueries } from "@tanstack/react-query";
import { SENDER_NAMES_MAX } from "#shared/ipc/review-contract.ts";
import { queryKeys } from "./query/keys.ts";
import { useWorkerClient } from "./worker-context.tsx";

interface SenderRef {
  readonly accountId: string;
  readonly messageId: string;
}

const nameKey = (accountId: string, messageId: string): string => `${accountId}|${messageId}`;

/** The rows' ids, a page's worth at a time per account: what one name lookup may ask for. */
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

/**
 * Who sent each row's mail, read live from the provider after the list is on screen, so a slow or missing answer
 * never holds the list back. Names live in this cache only (ADR 0014); a row without one has no name yet.
 */
export function useSenderNames(rows: readonly SenderRef[]): {
  /** The display name once read; undefined until then. */
  readonly nameOf: (accountId: string, messageId: string) => string | undefined;
  /** Every name has been asked for and answered (or failed). */
  readonly settled: boolean;
} {
  const client = useWorkerClient();
  const chunks = chunksOf(rows);
  const results = useQueries({
    queries: chunks.map(({ accountId, messageIds }) => ({
      queryKey: queryKeys.senderNames(accountId, messageIds),
      queryFn: () => client.call("review.senderNames", { accountId, messageIds }),
      // A name is read once per session: revisiting a list is instant.
      staleTime: Number.POSITIVE_INFINITY,
      gcTime: Number.POSITIVE_INFINITY,
      retry: false,
    })),
  });
  const names = new Map<string, string>();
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
