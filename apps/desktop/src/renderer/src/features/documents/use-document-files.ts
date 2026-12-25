import type { DocumentKind } from "@pochimail/documents/model/document-kind";
import { keepPreviousData, useInfiniteQuery } from "@tanstack/react-query";
import { queryKeys } from "#renderer/lib/query/keys.ts";
import { useWorkerClient } from "#renderer/lib/worker-context.tsx";

export function useDocumentFiles(accountIds: readonly string[], kind: DocumentKind | undefined) {
  const client = useWorkerClient();
  const query = useInfiniteQuery({
    queryKey: queryKeys.documentFiles(accountIds, kind ?? ""),
    enabled: kind !== undefined && accountIds.length > 0,
    initialPageParam: 0,
    placeholderData: keepPreviousData,
    queryFn: ({ pageParam }) =>
      client.call("documents.files", {
        accountIds: [...accountIds],
        ...(kind === undefined ? {} : { kind }),
        offset: pageParam,
      }),
    getNextPageParam: (last) => last.nextOffset ?? undefined,
  });
  return { query, files: query.data?.pages.flatMap((page) => page.files) ?? [] };
}
