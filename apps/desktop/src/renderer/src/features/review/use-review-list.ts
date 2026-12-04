import type { EmailType } from "@pochimail/classification/model/email-type";
import { toast, undoToast } from "@pochimail/ui/components/sonner";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import {
  type InfiniteData,
  useInfiniteQuery,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import { useEffect, useState } from "react";
import type { OutputOf } from "#shared/ipc/contract.ts";
import { queryKeys } from "../../lib/query/keys.ts";
import type { ReviewFilter } from "../../lib/review-filter.ts";
import { useIndexSenders } from "../../lib/use-index-senders.ts";
import { useSelectedAccounts } from "../../lib/use-selected-accounts.ts";
import { useWorkerClient } from "../../lib/worker-context.tsx";
import { matchesReview, picksMatches } from "./review-filter.ts";

type Page = OutputOf<"review.senders">;
/** One row of the list: a sender and its mail of this type. */
export type ReviewItem = Page["items"][number];

/** What the person can ask for on a selection (ADR 0012: delete is the Trash; unsubscribe has its own path). */
export type ReviewAction =
  | { readonly kind: "archive" }
  | { readonly kind: "trash" }
  | { readonly kind: "unsubscribe" }
  | { readonly kind: "label"; readonly label: string };

/** One key per sender across accounts: a sender key is only unique inside an account. */
export const rowKey = (item: Pick<ReviewItem, "accountId" | "senderKey">): string =>
  `${item.accountId}|${item.senderKey}`;

const DONE = {
  archive: "review.done.archive",
  trash: "review.done.trash",
  label: "review.done.label",
  unsubscribe: "review.done.unsubscribe",
} as const;

type Pages = InfiniteData<Page, string | undefined>;

/** The review list's data: the paged senders, the picks, and the actions with their undo (#133-#137). A `review` filter loads every page, so it shows all of what a recommendation described, with those rows picked until the person picks otherwise. */
export function useReviewList(type: EmailType, review?: ReviewFilter) {
  const t = useT();
  const client = useWorkerClient();
  const queryClient = useQueryClient();
  const { accountIds, loaded } = useSelectedAccounts();
  const [chosenByHand, setPicked] = useState<ReadonlySet<string> | null>(null);
  const key = queryKeys.reviewList(type, accountIds);

  const list = useInfiniteQuery({
    queryKey: key,
    enabled: loaded && accountIds.length > 0,
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) =>
      client.call("review.senders", {
        accountIds,
        type,
        sort: "impact",
        ...(pageParam === undefined ? {} : { cursor: pageParam }),
      }),
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
  useIndexSenders(accountIds, key);
  const { hasNextPage, isFetchingNextPage, fetchNextPage } = list;
  const wantsAll = review !== undefined;
  useEffect(() => {
    if (wantsAll && hasNextPage && !isFetchingNextPage) void fetchNextPage();
  }, [wantsAll, hasNextPage, isFetchingNextPage, fetchNextPage]);
  const first = list.data?.pages[0];
  const items = (list.data?.pages.flatMap((page) => page.items) ?? []).filter((item) =>
    matchesReview(review, item),
  );
  const picked: ReadonlySet<string> =
    chosenByHand ?? new Set(picksMatches(review) ? items.map(rowKey) : []);
  // Nothing protected is ever pickable, whatever the picks hold (ADR 0012).
  const chosen = items.filter((item) => picked.has(rowKey(item)) && !item.protectedMail);

  const refresh = () => {
    for (const root of ["review", "mailbox", "overview", "activity"])
      void queryClient.invalidateQueries({ queryKey: [root] });
  };
  const patch = (change: (item: ReviewItem) => ReviewItem | null) =>
    queryClient.setQueryData<Pages>(key, (data) =>
      data === undefined
        ? data
        : {
            ...data,
            pages: data.pages.map((page) => ({
              ...page,
              items: page.items.flatMap((item) => {
                const next = change(item);
                return next === null ? [] : [next];
              }),
            })),
          },
    );

  /** The ids of the picked senders' emails, per account: the actions work on emails, the rows are senders. */
  const messagesOf = async (): Promise<{ accountId: string; messageIds: string[] }[]> => {
    const groups: { accountId: string; messageIds: string[] }[] = [];
    for (const accountId of new Set(chosen.map((item) => item.accountId))) {
      const { messageIds } = await client.call("review.senderMessages", {
        accountId,
        type,
        senderKeys: chosen.filter((item) => item.accountId === accountId).map((i) => i.senderKey),
      });
      if (messageIds.length > 0) groups.push({ accountId, messageIds });
    }
    return groups;
  };

  const undo = useMutation({
    mutationFn: async (batchIds: readonly string[]) => {
      for (const batchId of batchIds) await client.call("cleanup.undo", { batchId });
    },
    onError: () => toast.error(t("review.failed")),
    onSettled: refresh,
  });

  const apply = useMutation({
    mutationFn: async (action: ReviewAction) => {
      const total = { applied: 0, refused: 0, failed: 0, batchIds: [] as string[] };
      for (const { accountId, messageIds } of await messagesOf()) {
        const answer = await client.call("cleanup.apply", {
          accountId,
          kind: action.kind,
          ...(action.kind === "label" ? { label: action.label } : {}),
          messageIds,
          confirmed: true,
        });
        total.applied += answer.applied;
        total.refused += answer.refused;
        total.failed += answer.failed;
        if (answer.applied > 0) total.batchIds.push(answer.batchId);
      }
      return { ...total, action };
    },
    onMutate: (action) => {
      const keys = new Set(chosen.map(rowKey));
      if (action.kind === "trash") patch((item) => (keys.has(rowKey(item)) ? null : item));
    },
    onSuccess: ({ applied, refused, failed, batchIds, action }) => {
      setPicked(new Set());
      if (applied === 0) {
        toast.error(t(failed > 0 ? "review.failed" : "review.done.none"));
        return;
      }
      const note = refused + failed > 0 ? ` ${t("review.done.partial", { refused, failed })}` : "";
      const message = `${t(DONE[action.kind], { count: applied })}${note}`;
      // An unsubscribe cannot be taken back (ADR 0013): its toast offers no Undo.
      if (action.kind === "unsubscribe") toast(message);
      else undoToast(message, () => undo.mutate(batchIds));
    },
    onError: () => toast.error(t("review.failed")),
    onSettled: refresh,
  });

  const keep = useMutation({
    mutationFn: async () => {
      let kept = 0;
      for (const { accountId, messageIds } of await messagesOf())
        kept += (await client.call("cleanup.keep", { accountId, messageIds })).kept;
      return kept;
    },
    onSuccess: (kept) => {
      setPicked(new Set());
      toast(t("review.done.keep", { count: kept }));
    },
    onError: () => toast.error(t("review.failed")),
    onSettled: refresh,
  });

  /** Moves the picks to another type, and the senders learn it (#287). Undo moves each group back to where it was. */
  const move = useMutation({
    mutationFn: async (to: EmailType) => {
      const was: { accountId: string; type: EmailType; messageIds: string[] }[] = [];
      let moved = 0;
      for (const { accountId, messageIds } of await messagesOf()) {
        const answer = await client.call("cleanup.retype", { accountId, type: to, messageIds });
        moved += answer.moved;
        for (const group of answer.previous) was.push({ accountId, ...group });
      }
      return { moved, was };
    },
    onMutate: (to) => {
      const keys = new Set(chosen.map(rowKey));
      if (to !== type) patch((item) => (keys.has(rowKey(item)) ? null : item));
    },
    onSuccess: ({ moved, was }) => {
      setPicked(new Set());
      if (moved === 0) {
        toast.error(t("review.done.none"));
        return;
      }
      undoToast(t("review.done.move", { count: moved }), () => undoMove.mutate(was));
    },
    onError: () => toast.error(t("review.failed")),
    onSettled: refresh,
  });
  const undoMove = useMutation({
    mutationFn: async (
      was: readonly { accountId: string; type: EmailType; messageIds: string[] }[],
    ) => {
      for (const group of was)
        await client.call("cleanup.retype", {
          accountId: group.accountId,
          type: group.type,
          messageIds: group.messageIds,
        });
    },
    onError: () => toast.error(t("review.failed")),
    onSettled: refresh,
  });

  const toggle = (item: ReviewItem, checked: boolean) => {
    const next = new Set(picked);
    if (checked) next.add(rowKey(item));
    else next.delete(rowKey(item));
    setPicked(next);
  };
  const pickAll = () =>
    setPicked(new Set(items.filter((item) => !item.protectedMail).map((item) => rowKey(item))));
  return {
    list,
    first,
    items,
    picked,
    chosen,
    toggle,
    pickAll,
    clear: () => setPicked(new Set()),
    apply,
    keep,
    move,
    noAccount: loaded && accountIds.length === 0,
    accountIds,
  };
}
