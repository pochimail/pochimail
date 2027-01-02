import { parseDocumentId } from "@pochimail/documents/model/saved-document";
import { Skeleton } from "@pochimail/ui/components/skeleton";
import { useLocale, useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useInfiniteQuery } from "@tanstack/react-query";
import { useState } from "react";
import { LinkRow, takeFocus } from "#renderer/lib/link-row.tsx";
import { LoadMore } from "#renderer/lib/load-more.tsx";
import { longMonthLabel } from "#renderer/lib/month-label.ts";
import { documentFilesQuery } from "#renderer/lib/query/document-queries.ts";
import { RetryButton, RetryLine } from "#renderer/lib/retry-line.tsx";
import { SectionTitle } from "#renderer/lib/screen-heading.tsx";
import { useOpenEmail } from "#renderer/lib/use-open-email.ts";
import { useWorkerClient } from "#renderer/lib/worker-context.tsx";

const FIRST_PAGE = 5;

export function CompanyDocuments({
  domain,
  accountIds,
  total,
}: {
  readonly domain: string;
  readonly accountIds: readonly string[];
  /** Left out while mail is still being read. */
  readonly total: number | undefined;
}) {
  const t = useT();
  const locale = useLocale();
  const openEmail = useOpenEmail();
  const files = useInfiniteQuery(
    documentFilesQuery(useWorkerClient(), accountIds, { domain }, FIRST_PAGE),
  );
  const listed = files.data?.pages.flatMap((page) => page.files) ?? [];
  const [added, setAdded] = useState((): number | undefined => undefined);
  const more = () => {
    setAdded(listed.length);
    void files.fetchNextPage();
  };
  const problem = (retry: () => void, focused: boolean) => (
    <RetryLine>
      {t("connections.documents.error")}
      <RetryButton ref={focused ? takeFocus : undefined} onClick={retry} />
    </RetryLine>
  );
  if (files.isError && listed.length === 0)
    return problem(() => {
      setAdded(0);
      void files.refetch();
    }, false);
  if (files.isPending && total !== undefined && total > 0) {
    return <Skeleton aria-hidden className="h-28 shrink-0" />;
  }
  if (listed.length === 0) return null;
  return (
    <section className="flex shrink-0 flex-col gap-1">
      <SectionTitle className="m-0 flex items-baseline gap-2">
        {t("connections.fact.documents")}
        {total !== undefined && (
          <span className="text-caption font-medium text-muted-foreground tabular-nums">
            {total.toLocaleString(locale)}
          </span>
        )}
      </SectionTitle>
      <ul className="m-0 list-none divide-y border-y p-0">
        {listed.map((file, index) => (
          <LinkRow
            key={`${file.accountId} ${file.id}`}
            title={t(`connections.document.${file.kind}`)}
            line={longMonthLabel(file.receivedAt, locale)}
            email={openEmail(file.accountId, parseDocumentId(file.id)?.messageId)}
            focused={index === added}
          />
        ))}
      </ul>
      {files.isFetchNextPageError ? (
        problem(more, true)
      ) : (
        <LoadMore pages={files} variant="ghost" onClick={more}>
          {t("review.list.more")}
        </LoadMore>
      )}
    </section>
  );
}
