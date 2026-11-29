import type { EmailType } from "@pochimail/classification/model/email-type";
import { Button } from "@pochimail/ui/components/button";
import { EmptyState } from "@pochimail/ui/components/empty-state";
import { Skeleton } from "@pochimail/ui/components/skeleton";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import type { OutputOf } from "#shared/ipc/contract.ts";
import { SECTION_TITLE_CLASS } from "../../lib/screen-heading.tsx";
import { useTopics } from "../../lib/use-topics.ts";
import { ReviewActionBar } from "./review-action-bar.tsx";
import { ReviewRows } from "./review-rows.tsx";
import { TrashDialog } from "./trash-dialog.tsx";
import { UnsubscribeDialog } from "./unsubscribe-dialog.tsx";
import { useReviewList } from "./use-review-list.ts";

type Listed = Extract<OutputOf<"review.list">, { status: "ok" }>;

function Note({ title, body }: { readonly title: string; readonly body: string }) {
  return (
    <section
      role="status"
      aria-live="polite"
      className="flex flex-col gap-2 rounded-xl bg-card p-5 shadow-sm"
    >
      <h2 className={SECTION_TITLE_CLASS}>{title}</h2>
      <p className="m-0 text-ui leading-normal text-muted-foreground">{body}</p>
    </section>
  );
}

/** The emails and the actions on them, once the provider has answered. */
function Listing({
  type,
  r,
  first,
}: {
  readonly type: EmailType;
  readonly r: ReturnType<typeof useReviewList>;
  readonly first: Listed;
}) {
  const t = useT();
  const topics = useTopics(r.accountIds, r.accountIds.length > 0);
  const [confirming, setConfirming] = useState<"trash" | "unsubscribe" | null>(null);
  const protectedOnly = type === "personal";
  const sizes = r.chosen.map((item) => item.sizeBytes);
  const freed = sizes.every((size) => size !== null)
    ? sizes.reduce<number>((sum, size) => sum + (size ?? 0), 0)
    : null;
  return (
    <div className="flex flex-col gap-6">
      <p className="m-0 max-w-prose text-ui leading-normal text-muted-foreground">
        {t(protectedOnly ? "review.list.people" : "review.list.intro", { count: first.total })}
      </p>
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
          count={r.chosen.length}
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
          count={r.chosen.length}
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
 * One list per type: exactly the emails the sidebar counts, with the actions on them (#133-#137). Subjects are read from
 * the provider on each call and live in this cache only (ADR 0014); offline the list shows the count.
 */
export function ReviewList({ type }: { readonly type: EmailType }) {
  const t = useT();
  const navigate = useNavigate();
  const r = useReviewList(type);
  const { first } = r;
  const empty = r.noAccount || (first?.status === "ok" && first.total === 0);
  const failed = r.list.isError || first?.status === "failed";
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
      {first?.status === "offline" && (
        <Note
          title={t("review.list.offline.title")}
          body={t("review.list.offline.body", { count: first.total })}
        />
      )}
      {first?.status === "ok" && first.total > 0 && <Listing type={type} r={r} first={first} />}
    </>
  );
}
