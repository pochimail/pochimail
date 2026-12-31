import { type QueryClient, queryOptions, useIsMutating } from "@tanstack/react-query";
import type { CleanupType } from "#renderer/lib/cleanup-types.ts";
import type { SectionRow } from "#renderer/lib/plan-runner.ts";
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

/** Every newsletter sender of one company, which is what a move on the company acts on. */
export const companySendersQuery = (
  client: RpcClient,
  domain: string,
  accountIds: readonly string[],
) =>
  queryOptions({
    queryKey: queryKeys.companySenders(domain, accountIds),
    enabled: accountIds.length > 0,
    queryFn: async () => {
      const rows: SectionRow[] = [];
      let cursor: string | undefined;
      do {
        const page = await client.call("review.senders", {
          accountIds: [...accountIds],
          type: "newsletter",
          domain,
          ...(cursor === undefined ? {} : { cursor }),
        });
        rows.push(...page.items);
        cursor = page.nextCursor ?? undefined;
      } while (cursor !== undefined);
      return rows;
    },
  });
