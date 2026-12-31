import type { DocumentKind } from "@pochimail/documents/model/document-kind";
import { keepPreviousData, useInfiniteQuery } from "@tanstack/react-query";
import { documentFilesQuery } from "#renderer/lib/query/document-queries.ts";
import { useWorkerClient } from "#renderer/lib/worker-context.tsx";

export function useDocumentFiles(accountIds: readonly string[], kind: DocumentKind | undefined) {
  const client = useWorkerClient();
  const query = useInfiniteQuery({
    ...documentFilesQuery(client, accountIds, kind === undefined ? {} : { kind }),
    enabled: kind !== undefined && accountIds.length > 0,
    placeholderData: keepPreviousData,
  });
  return { query, files: query.data?.pages.flatMap((page) => page.files) ?? [] };
}
