import type { ConnectionKind } from "@pochimail/mailbox/policies/connections";
import { infiniteQueryOptions, queryOptions } from "@tanstack/react-query";
import type { RpcClient } from "#shared/ipc/client.ts";
import { queryKeys } from "./keys.ts";

export const scopeInput = (accountId: string | undefined): { accountId?: string } =>
  accountId === undefined ? {} : { accountId };

export const connectionsQuery = (
  client: RpcClient,
  kind: ConnectionKind,
  closed: boolean,
  accountId?: string,
  narrowed: {
    readonly mark?: "change" | "close";
    readonly search?: string;
    readonly unopened?: string[];
  } = {},
) =>
  infiniteQueryOptions({
    queryKey: queryKeys.connections(kind, closed, accountId, narrowed),
    // The kind travels with the page, so a list kept while the next loads is never shown as another's.
    queryFn: async ({ pageParam }) => ({
      ...(await client.call("connections.list", {
        ...scopeInput(accountId),
        ...narrowed,
        kind,
        closed,
        offset: pageParam,
      })),
      kind,
    }),
    initialPageParam: 0,
    getNextPageParam: (last, pages) => {
      const read = pages.reduce((sum, page) => sum + page.connections.length, 0);
      return last.more ? read : undefined;
    },
  });

/** What each company sent. Read once and kept: a search or a filter does not change it. */
export const connectionCountsQuery = (client: RpcClient, accountId?: string) =>
  queryOptions({
    queryKey: queryKeys.connectionCounts(accountId),
    queryFn: () => client.call("connections.counts", scopeInput(accountId)),
  });

export const connectionHistoryQuery = (client: RpcClient, domain: string, accountId?: string) =>
  queryOptions({
    queryKey: queryKeys.connectionHistory(domain, accountId),
    queryFn: () => client.call("connections.history", { ...scopeInput(accountId), domain }),
  });

export const overviewMailboxQuery = (client: RpcClient, accountId?: string) =>
  queryOptions({
    queryKey: queryKeys.overviewMailbox(accountId),
    queryFn: () => client.call("overview.mailbox", scopeInput(accountId)),
  });
