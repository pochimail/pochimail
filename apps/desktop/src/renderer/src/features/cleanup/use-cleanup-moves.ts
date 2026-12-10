import { useQueries, useQuery } from "@tanstack/react-query";
import { CLEANUP_TYPES } from "#renderer/lib/cleanup-types.ts";
import { queryKeys } from "#renderer/lib/query/keys.ts";
import { useSelectedAccounts } from "#renderer/lib/use-selected-accounts.ts";
import { useWorkerClient } from "#renderer/lib/worker-context.tsx";
import { type Cleanup, cleanupOf } from "./moves.ts";

export type CleanupMoves =
  | { readonly status: "pending" | "error" | "noAccount" }
  | { readonly status: "ready"; readonly cleanup: Cleanup; readonly accounts: number };

export function useCleanupMoves(): CleanupMoves & { readonly retry: () => void } {
  const client = useWorkerClient();
  const { accountIds, loaded } = useSelectedAccounts();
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
  if (loaded && !enabled) return { status: "noAccount", retry };
  if (reads.some((read) => read?.isError)) return { status: "error", retry };
  if (!notification?.data || !newsletter?.data || !promotion?.data || !documents.data)
    return { status: "pending", retry };
  return {
    status: "ready",
    retry,
    accounts: accountIds.length,
    cleanup: cleanupOf(
      { notification: notification.data, newsletter: newsletter.data, promotion: promotion.data },
      documents.data.kinds,
    ),
  };
}
