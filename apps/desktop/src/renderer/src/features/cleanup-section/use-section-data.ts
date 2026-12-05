import type { EmailType } from "@pochimail/classification/model/email-type";
import type { SenderConfidence } from "@pochimail/cleanup/policies/sender-confidence";
import { type UseQueryResult, useInfiniteQuery, useQueries, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { REVIEW_PAGE_SIZE } from "#shared/ipc/review-contract.ts";
import { queryKeys } from "../../lib/query/keys.ts";
import type { ReviewFilter } from "../../lib/review-filter.ts";
import { useIndexSenders } from "../../lib/use-index-senders.ts";
import { useSelectedAccounts } from "../../lib/use-selected-accounts.ts";
import { useWorkerClient } from "../../lib/worker-context.tsx";
import type { SectionRow } from "./section-plan.ts";

/** Which senders one walk lists: one confidence of a section, or what an attention filter counted. */
export type SenderScope =
  | { readonly confidence: SenderConfidence }
  | { readonly review: ReviewFilter | undefined };

const scopeKey = (scope: SenderScope): string =>
  "confidence" in scope ? scope.confidence : `review:${scope.review ?? "all"}`;

/** The `review.senders` input of a scope. */
function scopeInput(scope: SenderScope) {
  if ("confidence" in scope) return { confidence: scope.confidence };
  return scope.review === undefined ? {} : { review: scope.review };
}

/** One type's senders for a scope, biggest first, a page at a time over the selected accounts. */
export function useSenderPages(type: EmailType, accountIds: readonly string[], scope: SenderScope) {
  const client = useWorkerClient();
  const inputAt = (cursor: string | undefined) => ({
    accountIds: [...accountIds],
    type,
    sort: "volume" as const,
    ...scopeInput(scope),
    ...(cursor === undefined ? {} : { cursor }),
  });
  const pages = useInfiniteQuery({
    queryKey: queryKeys.senderPages(type, accountIds, scopeKey(scope)),
    enabled: accountIds.length > 0,
    initialPageParam: undefined as string | undefined,
    queryFn: async ({ pageParam }) => {
      // The worker walks one account at a time: a short page goes on to the next account, so a page is full while there is more.
      const page = await client.call("review.senders", inputAt(pageParam));
      const items = [...page.items];
      let next = page.nextCursor;
      while (next !== null && items.length < REVIEW_PAGE_SIZE) {
        const more = await client.call("review.senders", inputAt(next));
        items.push(...more.items);
        next = more.nextCursor;
      }
      return { total: page.total, items, nextCursor: next };
    },
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
  const rows: SectionRow[] = pages.data?.pages.flatMap((page) => page.items) ?? [];
  return { pages, rows };
}

/**
 * A cleanup section's reads: its totals per confidence, the biggest senders of every account for the map, and a
 * walk per confidence group. Domains are learned meanwhile, so rows of one company merge (ADR 0014 addendum).
 */
export function useSectionData(type: EmailType) {
  const client = useWorkerClient();
  const { accountIds, list, loaded } = useSelectedAccounts();
  const totals = useQuery({
    queryKey: queryKeys.section(type, accountIds),
    enabled: accountIds.length > 0,
    queryFn: () => client.call("review.section", { accountIds, type }),
  });
  const maps = useQueries({
    queries: accountIds.map((accountId) => ({
      queryKey: queryKeys.sectionMap(type, accountId),
      queryFn: () =>
        client.call("review.senders", {
          accountIds: [accountId],
          type,
          sort: "volume" as const,
          limit: REVIEW_PAGE_SIZE,
        }),
    })),
  });
  const index = useIndexSenders(accountIds, ["review"]);
  const biggest = maps
    .flatMap((map) => map.data?.items ?? [])
    .sort((a, b) => b.emails - a.emails)
    .slice(0, REVIEW_PAGE_SIZE);
  return {
    accountIds,
    accounts: list,
    noAccount: loaded && accountIds.length === 0,
    totals,
    biggest,
    mapLoading: maps.some((map) => map.isPending),
    /** Learning the senders' domains: while it runs, rows may change keys. */
    index,
  };
}

export type SenderPages = ReturnType<typeof useSenderPages>;
/** One walk per confidence group of a section. */
export type SectionGroupPages = Readonly<Record<SenderConfidence, SenderPages>>;
/** The groups shown unfolded. */
export type Unfolded = ReadonlySet<SenderConfidence>;

/** The groups of a section, in the order Pochi's confidence falls: sure, the person's call, kept, protected. */
export const GROUP_ORDER: readonly SenderConfidence[] = ["sure", "call", "kept", "protected"];

/** Groups shown unfolded when a section opens: Kept and Protected wait to be asked for. */
export const FIRST_UNFOLDED: Unfolded = new Set(["sure", "call"]);

/** The walk of every confidence group of a section. */
export function useGroupPages(type: EmailType, accountIds: readonly string[]): SectionGroupPages {
  return {
    sure: useSenderPages(type, accountIds, { confidence: "sure" }),
    call: useSenderPages(type, accountIds, { confidence: "call" }),
    kept: useSenderPages(type, accountIds, { confidence: "kept" }),
    protected: useSenderPages(type, accountIds, { confidence: "protected" }),
  };
}

/** The rows the keys walk: the unfolded groups' rows, in order. */
export const walkedRows = (groups: SectionGroupPages, unfolded: Unfolded): SectionRow[] =>
  GROUP_ORDER.filter((confidence) => unfolded.has(confidence)).flatMap(
    (confidence) => groups[confidence].rows,
  );

/**
 * Whether the senders are still being prepared: while a domain run is in flight, rows can change keys (`s:` becomes
 * `d:`), so nothing may be picked or confirmed. A run that learned any domain has re-keyed rows: `onRekeyed` then
 * clears what the person picked under the old keys. A failed run never blocks; it offers to try again.
 */
export function useSendersReady(
  index: Pick<
    UseQueryResult<number>,
    "data" | "dataUpdatedAt" | "isFetching" | "isError" | "refetch"
  >,
  onRekeyed: () => void,
) {
  const [seen, setSeen] = useState(index.dataUpdatedAt);
  if (index.dataUpdatedAt !== seen) {
    setSeen(index.dataUpdatedAt);
    if ((index.data ?? 0) > 0) onRekeyed();
  }
  return {
    preparing: index.isFetching,
    failed: index.isError && !index.isFetching,
    retry: () => void index.refetch(),
  };
}
