import { queryOptions } from "@tanstack/react-query";
import type { RpcClient } from "#shared/ipc/client.ts";
import { queryKeys } from "./keys.ts";

const ACCOUNTS_EVERY_MS = 5_000;
const COUNT_EVERY_MS = 600;

export const readingAccountsQuery = (client: RpcClient, accountIds: readonly string[]) =>
  queryOptions({
    queryKey: queryKeys.readingAccounts(accountIds),
    queryFn: () => client.call("reading.accounts"),
    enabled: accountIds.length > 0,
    refetchInterval: (query) =>
      query.state.data?.some((entry) => entry.state === "reading") ? ACCOUNTS_EVERY_MS : false,
  });

export const readingCountQuery = (client: RpcClient, accountId: string) =>
  queryOptions({
    queryKey: queryKeys.readingCount(accountId),
    queryFn: () => client.call("reading.count", { accountId }),
    // Each answer is one step further in the count.
    refetchInterval: (query) => (query.state.data?.status === "counting" ? COUNT_EVERY_MS : false),
    gcTime: 0,
  });
