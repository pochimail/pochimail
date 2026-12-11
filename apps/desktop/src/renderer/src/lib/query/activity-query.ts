import { infiniteQueryOptions } from "@tanstack/react-query";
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
