import { type QueryClient, queryOptions, useIsMutating } from "@tanstack/react-query";
import type { CleanupType } from "#renderer/lib/cleanup-types.ts";
import type { RpcClient } from "#shared/ipc/client.ts";
import { queryKeys, queryRoots } from "./keys.ts";

export const sectionQuery = (client: RpcClient, type: CleanupType, accountIds: readonly string[]) =>
  queryOptions({
    queryKey: queryKeys.section(type, accountIds),
    enabled: accountIds.length > 0,
    queryFn: () => client.call("review.section", { accountIds: [...accountIds], type }),
  });

export const MOVE_KEY = ["mail.move"] as const;
export const PLAN_KEY = [...MOVE_KEY, "plan"] as const;

export const useMoving = (): boolean => useIsMutating({ mutationKey: MOVE_KEY }) > 0;

export const invalidateAfterCleanup = (queryClient: QueryClient): void => {
  const { review, mailbox, overview, activity } = queryRoots;
  for (const queryKey of [review, mailbox, overview, activity])
    void queryClient.invalidateQueries({ queryKey });
};
