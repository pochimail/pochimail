import { queryOptions } from "@tanstack/react-query";
import type { RpcClient } from "#shared/ipc/client.ts";
import { queryKeys } from "./keys.ts";

export const digestQuery = (client: RpcClient, accountId: string) =>
  queryOptions({
    queryKey: queryKeys.digest(accountId),
    queryFn: () => client.call("digest.get", { accountId }),
  });
