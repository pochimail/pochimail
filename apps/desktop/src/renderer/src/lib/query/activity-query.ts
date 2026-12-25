import { infiniteQueryOptions, queryOptions } from "@tanstack/react-query";
import type { RpcClient } from "#shared/ipc/client.ts";
import type { InputOf } from "#shared/ipc/contract.ts";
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

export type ActivityTarget = { readonly batchId: string } | { readonly actionId: string };

export const activityTarget = (entry: {
  readonly actionId: string;
  readonly batchId?: string | undefined;
}): ActivityTarget =>
  entry.batchId === undefined ? { actionId: entry.actionId } : { batchId: entry.batchId };

export const activityDetailPage = (
  client: RpcClient,
  target: ActivityTarget,
  account: string | undefined,
  cursor: string | undefined,
) =>
  client.call("activity.detail", {
    ...target,
    ...(account === undefined ? {} : { accountIds: [account] }),
    ...(cursor === undefined ? {} : { cursor }),
  });

export const activityDetailQuery = (
  client: RpcClient,
  target: ActivityTarget,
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
