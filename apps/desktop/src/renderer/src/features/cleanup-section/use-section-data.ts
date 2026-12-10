import type { EmailType } from "@pochimail/classification/model/email-type";
import type { SenderConfidence } from "@pochimail/cleanup/policies/sender-confidence";
import {
  keepPreviousData,
  useInfiniteQuery,
  useIsFetching,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { queryKeys } from "#renderer/lib/query/keys.ts";
import { holdSenderFill, SENDER_FILL } from "#renderer/lib/sender-fill.ts";
import { useSelectedAccounts } from "#renderer/lib/use-selected-accounts.ts";
import { useWorkerClient } from "#renderer/lib/worker-context.tsx";
import type { InputOf } from "#shared/ipc/contract.ts";
import { REVIEW_PAGE_SIZE } from "#shared/ipc/review-contract.ts";
import type { SectionRow, SectionTotals } from "./section-plan.ts";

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

export function useSectionData(type: EmailType) {
  const client = useWorkerClient();
  const { accountIds, list, loaded } = useSelectedAccounts();
  const totals = useQuery({
    queryKey: queryKeys.section(type, accountIds),
    enabled: accountIds.length > 0,
    queryFn: () => client.call("review.section", { accountIds, type }),
  });
  return {
    accountIds,
    accounts: list,
    noAccount: loaded && accountIds.length === 0,
    totals,
  };
}

export function useOutsideTotals(
  type: EmailType,
  accountIds: readonly string[],
  except: InputOf<"review.section">["except"],
  all: SectionTotals | undefined,
) {
  const client = useWorkerClient();
  const narrowed = (except ?? []).length > 0;
  const outside = useQuery({
    queryKey: [...queryKeys.section(type, accountIds), except],
    enabled: accountIds.length > 0 && narrowed,
    placeholderData: keepPreviousData,
    queryFn: () => client.call("review.section", { accountIds: [...accountIds], type, except }),
  });
  const retry = () => void outside.refetch();
  if (!narrowed) return { sure: all?.sure, fresh: true, failed: false, retry };
  return {
    sure: outside.data?.sure,
    fresh: outside.isSuccess && !outside.isPlaceholderData && !outside.isFetching,
    failed: outside.isError,
    retry,
  };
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

export function useSendersReady(onSettled: () => void) {
  const client = useWorkerClient();
  const queryClient = useQueryClient();
  useEffect(() => holdSenderFill(client, queryClient), [client, queryClient]);
  const preparing = useIsFetching({ queryKey: SENDER_FILL }) > 0;
  const [seen, setSeen] = useState(preparing);
  if (seen !== preparing) {
    setSeen(preparing);
    if (!preparing) onSettled();
  }
  return { preparing };
}
