import { queryOptions } from "@tanstack/react-query";
import type { RpcClient } from "#shared/ipc/client.ts";
import { queryKeys } from "./keys.ts";

export const scopeInput = (accountId: string | undefined): { accountId?: string } =>
  accountId === undefined ? {} : { accountId };

export const servicesQuery = (client: RpcClient, accountId?: string) =>
  queryOptions({
    queryKey: queryKeys.services(accountId),
    queryFn: () => client.call("services.overview", scopeInput(accountId)),
  });

export const overviewMailboxQuery = (client: RpcClient, accountId?: string) =>
  queryOptions({
    queryKey: queryKeys.overviewMailbox(accountId),
    queryFn: () => client.call("overview.mailbox", scopeInput(accountId)),
  });
