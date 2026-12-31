import { parseDocumentId } from "@pochimail/documents/model/saved-document";
import { Button } from "@pochimail/ui/components/button";
import { useLocale, useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useInfiniteQuery } from "@tanstack/react-query";
import { LoadMore } from "#renderer/lib/load-more.tsx";
import { longMonthLabel } from "#renderer/lib/month-label.ts";
import { documentFilesQuery } from "#renderer/lib/query/document-queries.ts";
import { SectionTitle } from "#renderer/lib/screen-heading.tsx";
import { useOpenEmail } from "#renderer/lib/use-open-email.ts";
import { useWorkerClient } from "#renderer/lib/worker-context.tsx";
import { LinkRow } from "./link-row.tsx";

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
  const files = useInfiniteQuery(documentFilesQuery(useWorkerClient(), accountIds, { domain }));
  const listed = files.data?.pages.flatMap((page) => page.files) ?? [];
  if (files.isError && listed.length === 0)
    return (
      <p role="alert" className="m-0 flex flex-wrap items-center gap-3 text-ui">
        {t("connections.documents.error")}
        <Button variant="secondary" size="sm" onClick={() => void files.refetch()}>
          {t("overview.retry")}
        </Button>
      </p>
    );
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
        {listed.map((file) => (
          <LinkRow
            key={`${file.accountId} ${file.id}`}
            title={t(`connections.document.${file.kind}`)}
            line={longMonthLabel(file.receivedAt, locale)}
            onOpen={openEmail(file.accountId, parseDocumentId(file.id)?.messageId)}
          />
        ))}
      </ul>
      <LoadMore pages={files} variant="ghost">
        {t("review.list.more")}
      </LoadMore>
    </section>
  );
}
