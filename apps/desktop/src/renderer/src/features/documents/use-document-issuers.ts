import type { DocumentKind } from "@pochimail/documents/model/document-kind";
import { keepPreviousData, useInfiniteQuery } from "@tanstack/react-query";
import { queryKeys } from "#renderer/lib/query/keys.ts";
import { useWorkerClient } from "#renderer/lib/worker-context.tsx";
import { type IssuerRow, type Kinds, shownKind } from "./documents-view.ts";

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
    placeholderData: keepPreviousData,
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

export function useShownIssuers(
  accountIds: readonly string[],
  found: Kinds | undefined,
  asked: { readonly kind?: DocumentKind | undefined; readonly year?: string | undefined },
) {
  const shown = found === undefined ? undefined : shownKind(found.kinds, asked.kind);
  const year = asked.kind === shown ? asked.year : undefined;
  return { shown, issuers: useDocumentIssuers({ accountIds, kind: shown, year }) };
}
