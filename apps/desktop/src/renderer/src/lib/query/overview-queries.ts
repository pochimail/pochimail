import type { ServiceLevel } from "@pochimail/cleanup/policies/service-level";
import { infiniteQueryOptions, queryOptions } from "@tanstack/react-query";
import type { RpcClient } from "#shared/ipc/client.ts";
import { queryKeys } from "./keys.ts";

export const scopeInput = (accountId: string | undefined): { accountId?: string } =>
  accountId === undefined ? {} : { accountId };

export const servicesQuery = (client: RpcClient, accountId?: string) =>
  queryOptions({
    queryKey: queryKeys.services(accountId),
    queryFn: () => client.call("services.overview", scopeInput(accountId)),
  });

export const serviceListQuery = (client: RpcClient, level: ServiceLevel, accountId?: string) =>
  infiniteQueryOptions({
    queryKey: queryKeys.serviceList(level, accountId),
    queryFn: ({ pageParam }) =>
      client.call("services.list", { ...scopeInput(accountId), level, offset: pageParam }),
    initialPageParam: 0,
    getNextPageParam: (last, pages) => {
      const read = pages.reduce((sum, page) => sum + page.services.length, 0);
      return read < last.total ? read : undefined;
    },
  });

export const overviewMailboxQuery = (client: RpcClient, accountId?: string) =>
  queryOptions({
    queryKey: queryKeys.overviewMailbox(accountId),
    queryFn: () => client.call("overview.mailbox", scopeInput(accountId)),
  });
