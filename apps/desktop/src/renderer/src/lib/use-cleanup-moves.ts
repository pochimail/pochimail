import { useQueries, useQuery } from "@tanstack/react-query";
import { CLEANUP_TYPES } from "./cleanup-types.ts";
import { type Cleanup, cleanupOf, type Reading, readingOf } from "./moves.ts";
import { digestQuery } from "./query/digest-query.ts";
import { queryKeys } from "./query/keys.ts";
import { useScanFailure } from "./scan-failure.ts";
import { useScanStatus, useSeenProgress } from "./scan-status.tsx";
import { useSelectedAccounts } from "./use-selected-accounts.ts";
import { useWorkerClient } from "./worker-context.tsx";

export type CleanupMoves =
  | { readonly status: "pending" | "error" | "noAccount" }
  | { readonly status: "ready"; readonly cleanup: Cleanup; readonly accounts: number };

export function useReading(accountIds: readonly string[]): Reading | null {
  const client = useWorkerClient();
  const seen = useSeenProgress();
  const digests = useQueries({
    queries: accountIds.map((accountId) => digestQuery(client, accountId)),
  });
  const unread = accountIds.filter((id, index) => {
    const digest = digests[index];
    return (
      seen[id]?.event.phase !== "done" &&
      digest?.isSuccess === true &&
      digest.data.generatedAt === undefined
    );
  });
  return readingOf(useScanStatus(unread), useScanFailure(), unread.length > 0);
}

export function useCleanupMoves(): CleanupMoves & {
  readonly retry: () => void;
  readonly reading: Reading | null;
} {
  const client = useWorkerClient();
  const { accountIds, loaded } = useSelectedAccounts();
  const reading = useReading(accountIds);
  const enabled = accountIds.length > 0;
  const [notification, newsletter, promotion] = useQueries({
    queries: CLEANUP_TYPES.map((type) => ({
      queryKey: queryKeys.section(type, accountIds),
      enabled,
      queryFn: () => client.call("review.section", { accountIds, type }),
    })),
  });
  const documents = useQuery({
    queryKey: queryKeys.documentKinds(accountIds),
    enabled,
    queryFn: () => client.call("documents.kinds", { accountIds }),
  });
  const reads = [notification, newsletter, promotion, documents];
  const retry = () => {
    for (const read of reads) if (read?.isError) void read.refetch();
  };
  if (loaded && !enabled) return { status: "noAccount", retry, reading };
  if (reads.some((read) => read?.isError)) return { status: "error", retry, reading };
  if (!notification?.data || !newsletter?.data || !promotion?.data || !documents.data)
    return { status: "pending", retry, reading };
  return {
    status: "ready",
    retry,
    reading,
    accounts: accountIds.length,
    cleanup: cleanupOf(
      { notification: notification.data, newsletter: newsletter.data, promotion: promotion.data },
      documents.data.kinds,
    ),
  };
}
