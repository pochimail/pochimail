import type { DocumentKind } from "@pochimail/documents/model/document-kind";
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

export const issuerFilesQuery = (
  client: RpcClient,
  scope: {
    readonly accountIds: readonly string[];
    readonly kind: DocumentKind;
    readonly domain: string;
    readonly year: string | undefined;
  },
) =>
  queryOptions({
    queryKey: queryKeys.documentFiles(scope.accountIds, scope.kind, scope.domain, scope.year),
    enabled: scope.accountIds.length > 0,
    queryFn: () =>
      client.call("documents.files", {
        accountIds: [...scope.accountIds],
        kind: scope.kind,
        domain: scope.domain,
        ...(scope.year === undefined ? {} : { datePrefix: scope.year }),
      }),
  });
