import type { EmailType } from "@pochimail/classification/model/email-type";
import type { SenderConfidence } from "@pochimail/cleanup/policies/sender-confidence";
import { useInfiniteQuery, useQueries, useQuery } from "@tanstack/react-query";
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
  useIndexSenders(accountIds, ["review"]);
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
  };
}
