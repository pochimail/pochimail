import type { DocumentKind } from "@pochimail/documents/model/document-kind";
import { useInfiniteQuery } from "@tanstack/react-query";
import { queryKeys } from "#renderer/lib/query/keys.ts";
import { useWorkerClient } from "#renderer/lib/worker-context.tsx";
import type { IssuerRow } from "./documents-view.ts";

/** The issuers of one kind in one year (the newest year without one), a page at a time. */
export function useDocumentIssuers(options: {
  readonly accountIds: readonly string[];
  readonly kind: DocumentKind | undefined;
  readonly year: string | undefined;
}) {
  const client = useWorkerClient();
  const { accountIds, kind, year } = options;
  const query = useInfiniteQuery({
    queryKey: queryKeys.documentIssuers(accountIds, kind ?? "", year),
    enabled: kind !== undefined && accountIds.length > 0,
    initialPageParam: 0,
    queryFn: ({ pageParam }) =>
      client.call("documents.issuers", {
        accountIds: [...accountIds],
        kind: kind ?? "other",
        ...(year === undefined ? {} : { year }),
        offset: pageParam,
      }),
    getNextPageParam: (last) => last.nextOffset ?? undefined,
  });
  const first = query.data?.pages[0];
  const issuers: IssuerRow[] = query.data?.pages.flatMap((page) => page.issuers) ?? [];
  return { query, years: first?.years ?? [], year: first?.year ?? undefined, issuers };
}
