import { queryOptions } from "@tanstack/react-query";
import type { RpcClient } from "#shared/ipc/client.ts";
import { queryKeys } from "./keys.ts";

export const overviewMailboxQuery = (client: RpcClient, accountId?: string) =>
  queryOptions({
    queryKey: queryKeys.overviewMailbox(accountId),
    queryFn: () => client.call("overview.mailbox", accountId === undefined ? {} : { accountId }),
  });
