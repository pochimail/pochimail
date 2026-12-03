import type { EmailType } from "@pochimail/classification/model/email-type";
import { Button } from "@pochimail/ui/components/button";
import { EmptyState } from "@pochimail/ui/components/empty-state";
import { Skeleton } from "@pochimail/ui/components/skeleton";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import type { OutputOf } from "#shared/ipc/contract.ts";
import type { ReviewFilter } from "../../lib/review-filter.ts";
import { useTopics } from "../../lib/use-topics.ts";
import { ReviewActionBar } from "./review-action-bar.tsx";
import { ReviewRows } from "./review-rows.tsx";
import { TrashDialog } from "./trash-dialog.tsx";
import { UnsubscribeDialog } from "./unsubscribe-dialog.tsx";
import { useReviewList } from "./use-review-list.ts";

type Listed = OutputOf<"review.senders">;

/** The senders and the actions on their emails. */
function Listing({
  type,
  review,
  r,
  first,
}: {
  readonly type: EmailType;
  readonly review: ReviewFilter | undefined;
  readonly r: ReturnType<typeof useReviewList>;
  readonly first: Listed;
}) {
  const t = useT();
  const navigate = useNavigate();
  const topics = useTopics(r.accountIds, r.accountIds.length > 0);
  const [confirming, setConfirming] = useState<"trash" | "unsubscribe" | null>(null);
  const protectedOnly = type === "personal";
  const emails = r.chosen.reduce((sum, item) => sum + item.emails, 0);
  const sizes = r.chosen.map((item) => item.sizeBytes);
  const freed = sizes.every((size) => size !== null)
    ? sizes.reduce<number>((sum, size) => sum + (size ?? 0), 0)
    : null;
  const shown = r.items.reduce((sum, item) => sum + item.emails, 0);
  return (
    <div className="flex flex-col gap-6">
      {review === undefined ? (
        <p className="m-0 max-w-prose text-ui leading-normal text-muted-foreground">
          {t(protectedOnly ? "review.list.people" : "review.list.intro", { count: first.total })}
        </p>
      ) : (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <p role="status" className="m-0 max-w-prose text-ui leading-normal text-muted-foreground">
            {t(`review.filter.${review}`, { count: shown })}
          </p>
          <Button
            variant="secondary"
            onClick={() =>
              void navigate({
                to: ".",
                search: (prev) => {
                  const { review: _shown, ...rest } = prev;
                  return rest;
                },
              })
            }
          >
            {t("review.filter.all")}
          </Button>
        </div>
      )}
      {!protectedOnly && (
        <ReviewActionBar
          pickedCount={r.chosen.length}
          busy={r.apply.isPending}
          topics={topics.data ?? []}
          onAll={r.pickAll}
          onClear={r.clear}
          canUnsubscribe={type === "newsletter" || type === "promotion"}
          onUnsubscribe={() => setConfirming("unsubscribe")}
          onKeep={() => r.keep.mutate()}
          type={type}
          onMove={(to) => r.move.mutate(to)}
          onTrash={() => setConfirming("trash")}
          onAct={(action) => r.apply.mutate(action)}
          t={t}
        />
      )}
      <ReviewRows items={r.items} picked={r.picked} onToggle={r.toggle} t={t} />
      {r.list.hasNextPage && (
        <Button
          variant="secondary"
          className="self-start"
          disabled={r.list.isFetchingNextPage}
          onClick={() => void r.list.fetchNextPage()}
        >
          {t("review.list.more")}
        </Button>
      )}
      {confirming === "trash" && (
        <TrashDialog
          count={emails}
          sizeBytes={freed}
          t={t}
          onCancel={() => setConfirming(null)}
          onConfirm={() => {
            setConfirming(null);
            r.apply.mutate({ kind: "trash" });
          }}
        />
      )}
      {confirming === "unsubscribe" && (
        <UnsubscribeDialog
          count={emails}
          t={t}
          onCancel={() => setConfirming(null)}
          onConfirm={() => {
            setConfirming(null);
            r.apply.mutate({ kind: "unsubscribe" });
          }}
        />
      )}
    </div>
  );
}

/**
 * One list per type, one row per sender, with the actions on their emails (#133-#137). It is read from the store, so
 * it shows at once; names follow from the provider and live in this cache only (ADR 0014).
 */
export function ReviewList({
  type,
  review,
}: {
  readonly type: EmailType;
  readonly review?: ReviewFilter | undefined;
}) {
  const t = useT();
  const navigate = useNavigate();
  const r = useReviewList(type, review);
  const { first } = r;
  const empty = r.noAccount || first?.total === 0;
  const failed = r.list.isError;
  return (
    <>
      {empty && (
        <EmptyState
          className="mt-4"
          role="status"
          pose="happy"
          title={t("state.emptyCategory.title")}
          description={t("state.emptyCategory.body")}
          action={{
            label: t("action.backToOverview"),
            onClick: () => void navigate({ to: "/overview" }),
          }}
        />
      )}
      {!empty && r.list.isPending && (
        <div role="status" aria-label={t("review.list.loading")} className="flex flex-col gap-3">
          <Skeleton className="h-16" />
          <Skeleton className="h-16" />
        </div>
      )}
      {failed && (
        <EmptyState
          title={t("review.list.error.title")}
          action={{ label: t("overview.retry"), onClick: () => void r.list.refetch() }}
        />
      )}
      {first !== undefined && first.total > 0 && (
        <Listing type={type} review={review} r={r} first={first} />
      )}
    </>
  );
}
