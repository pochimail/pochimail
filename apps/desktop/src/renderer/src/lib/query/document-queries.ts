import type { DocumentKind } from "@pochimail/documents/model/document-kind";
import { infiniteQueryOptions, queryOptions } from "@tanstack/react-query";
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

export const documentFilesQuery = (
  client: RpcClient,
  accountIds: readonly string[],
  of: { readonly kind?: DocumentKind; readonly domain?: string },
  firstPage?: number,
) =>
  infiniteQueryOptions({
    queryKey: queryKeys.documentFiles(accountIds, of),
    enabled: accountIds.length > 0,
    initialPageParam: 0,
    queryFn: ({ pageParam }) =>
      client.call("documents.files", {
        accountIds: [...accountIds],
        ...of,
        offset: pageParam,
        ...(pageParam === 0 && firstPage !== undefined ? { limit: firstPage } : {}),
      }),
    getNextPageParam: (last) => last.nextOffset ?? undefined,
  });
