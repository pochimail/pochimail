import type { EmailType } from "@pochimail/classification/model/email-type";
import type { SenderConfidence } from "@pochimail/cleanup/policies/sender-confidence";
import { useInfiniteQuery } from "@tanstack/react-query";
import { queryKeys } from "#renderer/lib/query/keys.ts";
import { useWorkerClient } from "#renderer/lib/worker-context.tsx";
import { REVIEW_PAGE_SIZE } from "#shared/ipc/review-contract.ts";
import type { SectionRow } from "./section-plan.ts";

function useSenderPages(
  type: EmailType,
  accountIds: readonly string[],
  confidence: SenderConfidence,
) {
  const client = useWorkerClient();
  const inputAt = (cursor: string | undefined) => ({
    accountIds: [...accountIds],
    type,
    sort: "volume" as const,
    confidence,
    ...(cursor === undefined ? {} : { cursor }),
  });
  const pages = useInfiniteQuery({
    queryKey: queryKeys.senderPages(type, accountIds, confidence),
    enabled: accountIds.length > 0,
    initialPageParam: undefined as string | undefined,
    queryFn: async ({ pageParam }) => {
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

export type SenderPages = ReturnType<typeof useSenderPages>;
export type SectionGroupPages = Readonly<Record<SenderConfidence, SenderPages>>;
export type Unfolded = ReadonlySet<SenderConfidence>;

export const GROUP_ORDER: readonly SenderConfidence[] = ["sure", "call", "kept", "protected"];

export const FIRST_UNFOLDED: Unfolded = new Set(["sure", "call"]);

export function useGroupPages(type: EmailType, accountIds: readonly string[]): SectionGroupPages {
  return {
    sure: useSenderPages(type, accountIds, "sure"),
    call: useSenderPages(type, accountIds, "call"),
    kept: useSenderPages(type, accountIds, "kept"),
    protected: useSenderPages(type, accountIds, "protected"),
  };
}

export const walkedRows = (groups: SectionGroupPages, unfolded: Unfolded): SectionRow[] =>
  GROUP_ORDER.filter((confidence) => unfolded.has(confidence)).flatMap(
    (confidence) => groups[confidence].rows,
  );
