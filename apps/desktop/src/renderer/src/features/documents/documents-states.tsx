import { EmptyState, EmptyStateTitle } from "@pochimail/ui/components/empty-state";
import { NextUp, NextUpNow, NextUpStep } from "@pochimail/ui/components/next-up";
import { Skeleton } from "@pochimail/ui/components/skeleton";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { RowsLoading } from "./document-rows.tsx";

export function LoadingSheet() {
  const t = useT();
  return (
    <div role="status" aria-label={t("documents.loading")} className="flex flex-col gap-6">
      <Skeleton className="h-43 rounded-2xl" />
      <RowsLoading />
    </div>
  );
}

export function ReadingNext({ unread }: { readonly unread: number }) {
  const t = useT();
  return (
    <NextUp title={t("overview.next.title")}>
      <NextUpStep
        object="envelope"
        state="now"
        title={
          <>
            {t("documents.next.read.title")}
            <NextUpNow>{t("overview.next.now")}</NextUpNow>
          </>
        }
        description={t("documents.next.read.body", { count: unread })}
      />
      <NextUpStep object="cabinet" title={t("documents.next.list.title")} />
      <NextUpStep
        object="folder"
        title={t("overview.next.documents.title")}
        description={t("overview.next.documents.body")}
      />
    </NextUp>
  );
}

export function NoDocuments() {
  const t = useT();
  return (
    <EmptyState object="cabinet">
      <EmptyStateTitle>{t("documents.empty.title")}</EmptyStateTitle>
    </EmptyState>
  );
}
