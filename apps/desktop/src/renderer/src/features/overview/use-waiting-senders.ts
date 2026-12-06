import { EMAIL_TYPES } from "@pochimail/classification/model/email-type";
import { useInfiniteQuery } from "@tanstack/react-query";
import { queryKeys } from "#renderer/lib/query/keys.ts";
import { useWorkerClient } from "#renderer/lib/worker-context.tsx";
import { REVIEW_PAGE_SIZE } from "#shared/ipc/review-contract.ts";
import type { AttentionFilter } from "./plan-view.ts";
import { type FetchWaiting, firstStreams, mergeSenders, nextWaitingPage } from "./waiting-pages.ts";

/** The senders an attention filter counts over the accounts, oldest first, a page at a time; read only while `open`. */
export function useWaitingSenders(
  filter: AttentionFilter,
  accountIds: readonly string[],
  open: boolean,
) {
  const client = useWorkerClient();
  const fetch: FetchWaiting = async (stream) => {
    const page = await client.call("review.senders", {
      accountIds: [stream.accountId],
      type: stream.type,
      review: filter,
      sort: "oldest",
      ...(stream.cursor === undefined || stream.cursor === null ? {} : { cursor: stream.cursor }),
    });
    return {
      nextCursor: page.nextCursor,
      asOf: page.asOf,
      items: page.items.map((item) => ({
        accountId: item.accountId,
        senderKey: item.senderKey,
        domain: item.domain,
        emails: item.emails,
        firstAt: item.firstAt,
      })),
    };
  };
  const pages = useInfiniteQuery({
    queryKey: queryKeys.waiting(filter, accountIds),
    enabled: open && accountIds.length > 0,
    initialPageParam: firstStreams(accountIds, EMAIL_TYPES),
    queryFn: ({ pageParam }) => nextWaitingPage(pageParam, fetch, REVIEW_PAGE_SIZE),
    getNextPageParam: (last) => last.next ?? undefined,
  });
  return {
    pages,
    /** The worker's clock at the first read: every age is read against it, as the Overview's oldest wait is. */
    asOf: pages.data?.pages[0]?.asOf,
    rows:
      pages.data === undefined
        ? undefined
        : mergeSenders(pages.data.pages.flatMap((page) => page.rows)),
  };
}
