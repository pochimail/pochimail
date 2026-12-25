import { queryOptions } from "@tanstack/react-query";
import type { RpcClient } from "#shared/ipc/client.ts";
import { queryKeys } from "./keys.ts";

export const documentKindsQuery = (client: RpcClient, accountIds: readonly string[]) =>
  queryOptions({
    queryKey: queryKeys.documentKinds(accountIds),
    enabled: accountIds.length > 0,
    queryFn: () => client.call("documents.kinds", { accountIds: [...accountIds] }),
  });

export const otherTypesQuery = (client: RpcClient, accountIds: readonly string[]) =>
  queryOptions({
    queryKey: queryKeys.documentOtherTypes(accountIds),
    enabled: accountIds.length > 0,
    queryFn: () => client.call("documents.otherTypes", { accountIds: [...accountIds] }),
  });
