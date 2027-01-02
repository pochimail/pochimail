import { infiniteQueryOptions, queryOptions } from "@tanstack/react-query";
import type { RpcClient } from "#shared/ipc/client.ts";
import type { InputOf } from "#shared/ipc/contract.ts";
import { activityDetailPage, type activityTarget } from "#shared/undo-entry.ts";
import { queryKeys } from "./keys.ts";

export type ActivityShow = NonNullable<InputOf<"activity.list">["show"]>;

export const activityQuery = (
  client: RpcClient,
  account: string | undefined,
  show: ActivityShow | undefined,
) =>
  infiniteQueryOptions({
    queryKey: queryKeys.activity(account, show),
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) =>
      client.call("activity.list", {
        ...(account === undefined ? {} : { accountIds: [account] }),
        ...(show === undefined ? {} : { show }),
        ...(pageParam === undefined ? {} : { cursor: pageParam }),
      }),
    getNextPageParam: (page) => page.nextCursor ?? undefined,
  });

export const activityDetailQuery = (
  client: RpcClient,
  target: ReturnType<typeof activityTarget>,
  account: string | undefined,
) =>
  infiniteQueryOptions({
    queryKey: queryKeys.activityDetail(
      "batchId" in target ? target.batchId : target.actionId,
      account,
    ),
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) => activityDetailPage(client, target, account, pageParam),
    getNextPageParam: (page) => page.nextCursor ?? undefined,
  });

export const activityStartedQuery = (client: RpcClient, account: string | undefined) =>
  queryOptions({
    queryKey: queryKeys.activityStarted(account),
    queryFn: () =>
      client.call("activity.started", account === undefined ? {} : { accountIds: [account] }),
    select: (answer) => answer.started,
  });
