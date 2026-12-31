import { type QueryClient, queryOptions } from "@tanstack/react-query";
import type { RpcClient } from "#shared/ipc/client.ts";
import { queryKeys, queryRoots } from "./keys.ts";

export const appStateQuery = (client: RpcClient) =>
  queryOptions({
    queryKey: queryKeys.appState(),
    queryFn: () => client.call("app.state"),
  });

export const accountsQuery = (client: RpcClient) =>
  queryOptions({
    queryKey: queryKeys.accounts(),
    queryFn: () => client.call("accounts.list"),
  });

export const syncStatusQuery = (client: RpcClient, accountIds: readonly string[]) =>
  queryOptions({
    queryKey: queryKeys.syncStatus(accountIds),
    queryFn: () => client.call("sync.status", { accountIds: [...accountIds] }),
  });

export const providersQuery = (client: RpcClient) =>
  queryOptions({
    queryKey: queryKeys.providers(),
    queryFn: () => client.call("accounts.providers"),
    staleTime: Number.POSITIVE_INFINITY,
  });

export const imapServerQuery = (client: RpcClient, accountId: string) =>
  queryOptions({
    queryKey: queryKeys.imapServer(accountId),
    queryFn: () => client.call("accounts.imapServer", { accountId }),
    // Read again each time: a reconnect may have changed it.
    gcTime: 0,
  });

export const imapPresetQuery = (client: RpcClient, address: string) =>
  queryOptions({
    queryKey: queryKeys.imapPreset(address),
    queryFn: () => client.call("accounts.imapPreset", { address }),
    staleTime: Number.POSITIVE_INFINITY,
  });

const mentions = (key: readonly unknown[], accountId: string): boolean =>
  JSON.stringify(key).includes(JSON.stringify(accountId));

const ACCOUNT_DEPENDENT = [
  queryKeys.accounts(),
  queryRoots.overview,
  queryRoots.review,
  queryRoots.mailbox,
  queryRoots.scan,
  queryKeys.digest(),
] as const;

export const dropAccountQueries = (queryClient: QueryClient, accountId: string): void => {
  queryClient.removeQueries({ predicate: (query) => mentions(query.queryKey, accountId) });
  for (const queryKey of ACCOUNT_DEPENDENT) void queryClient.invalidateQueries({ queryKey });
};
