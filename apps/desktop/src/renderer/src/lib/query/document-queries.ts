import { queryOptions } from "@tanstack/react-query";
import type { RpcClient } from "#shared/ipc/client.ts";
import { queryKeys } from "./keys.ts";

/** Other by type with the hides: under the Documents prefix, so a save, a hide or a show refreshes it. */
export const otherTypesQuery = (client: RpcClient, accountIds: readonly string[]) =>
  queryOptions({
    queryKey: queryKeys.documentOtherTypes(accountIds),
    enabled: accountIds.length > 0,
    queryFn: () => client.call("documents.otherTypes", { accountIds: [...accountIds] }),
  });
