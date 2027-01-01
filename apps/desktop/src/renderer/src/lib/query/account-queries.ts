import { infiniteQueryOptions, type QueryClient, queryOptions } from "@tanstack/react-query";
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

export const openableEmailQuery = (client: RpcClient, accountIds: readonly string[]) =>
  queryOptions({
    queryKey: queryKeys.openableEmail(accountIds),
    queryFn: () => client.call("accounts.openableEmail"),
  });

export const senderMailQuery = (client: RpcClient, domain: string, accountIds: readonly string[]) =>
  infiniteQueryOptions({
    queryKey: queryKeys.senderMail(domain, accountIds),
    queryFn: ({ pageParam }) =>
      client.call("mail.fromSender", {
        accountIds: [...accountIds],
        domain,
        ...(pageParam === null ? {} : { cursor: pageParam }),
      }),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.nextCursor,
    // Subjects are shown, not kept: gone as soon as the list closes.
    gcTime: 0,
  });

export const passwordServerQuery = (client: RpcClient, accountId: string) =>
  queryOptions({
    queryKey: queryKeys.passwordServer(accountId),
    queryFn: () => client.call("accounts.passwordServer", { accountId }),
    // Read again each time: a reconnect may have changed it.
    gcTime: 0,
  });

export const passwordPresetQuery = (client: RpcClient, address: string) =>
  queryOptions({
    queryKey: queryKeys.passwordPreset(address),
    queryFn: () => client.call("accounts.passwordPreset", { address }),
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
