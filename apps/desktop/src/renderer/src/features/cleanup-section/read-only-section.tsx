import type { EmailType } from "@pochimail/classification/model/email-type";
import { Button } from "@pochimail/ui/components/button";
import { Skeleton } from "@pochimail/ui/components/skeleton";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useNavigate } from "@tanstack/react-router";
import type { ReviewFilter } from "../../lib/review-filter.ts";
import { PageHeading } from "../../lib/screen-heading.tsx";
import { TYPE_LABELS } from "../../lib/type-labels.ts";
import { useIndexSenders } from "../../lib/use-index-senders.ts";
import { useSelectedAccounts } from "../../lib/use-selected-accounts.ts";
import { SenderRows } from "./sender-list.tsx";
import { useSenderPages } from "./use-section-data.ts";

/**
 * Personal and Transactional: who writes, biggest first, read-only (no picks, no actions). The Overview's waiting,
 * deadlines and important links land here with their filter.
 */
export function ReadOnlySection({
  type,
  review,
}: {
  readonly type: EmailType;
  readonly review: ReviewFilter | undefined;
}) {
  const t = useT();
  const navigate = useNavigate();
  const { accountIds } = useSelectedAccounts();
  const { pages, rows } = useSenderPages(type, accountIds, { review });
  useIndexSenders(accountIds, ["review"]);
  const first = pages.data?.pages[0];
  return (
    <>
      <PageHeading
        title={t(TYPE_LABELS[type])}
        note={first === undefined ? undefined : t("review.row.emails", { count: first.total })}
      />
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <p role="status" className="m-0 max-w-prose text-ui text-muted-foreground">
          {review === undefined
            ? t("section.readOnly")
            : t(`review.filter.${review}`, { count: first?.total ?? 0 })}
        </p>
        {review !== undefined && (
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
        )}
      </div>
      {pages.isPending ? <Skeleton className="h-40" /> : <SenderRows rows={rows} t={t} />}
      {pages.hasNextPage && (
        <Button
          variant="secondary"
          className="self-start"
          disabled={pages.isFetchingNextPage}
          onClick={() => void pages.fetchNextPage()}
        >
          {t("review.list.more")}
        </Button>
      )}
    </>
  );
}
