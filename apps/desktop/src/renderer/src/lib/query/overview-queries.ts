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
) =>
  infiniteQueryOptions({
    queryKey: queryKeys.connections(kind, closed, accountId),
    queryFn: ({ pageParam }) =>
      client.call("connections.list", {
        ...scopeInput(accountId),
        kind,
        closed,
        offset: pageParam,
      }),
    initialPageParam: 0,
    getNextPageParam: (last, pages) => {
      const read = pages.reduce((sum, page) => sum + page.connections.length, 0);
      return read < last.counts[kind] - (closed ? 0 : last.closed) ? read : undefined;
    },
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
