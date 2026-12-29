import {
  EmptyState,
  EmptyStateDescription,
  EmptyStateTitle,
} from "@pochimail/ui/components/empty-state";
import { NextUp, NextUpNow, NextUpStep } from "@pochimail/ui/components/next-up";
import { Skeleton } from "@pochimail/ui/components/skeleton";
import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { RowsLoading } from "./document-rows.tsx";
import type { Sheet } from "./documents-view.ts";

function LoadingSheet({ t }: { readonly t: T }) {
  return (
    <div role="status" aria-label={t("documents.loading")} className="flex flex-col gap-6">
      <Skeleton className="h-43 rounded-2xl" />
      <RowsLoading />
    </div>
  );
}

function ReadingNext({ unread, t }: { readonly unread: number; readonly t: T }) {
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

export function DocumentsStates({
  sheet,
  unread,
  t,
}: {
  readonly sheet: Exclude<Sheet, "library">;
  readonly unread: number;
  readonly t: T;
}) {
  if (sheet === "loading") {
    return <LoadingSheet t={t} />;
  }
  if (sheet === "reading") {
    return <ReadingNext unread={unread} t={t} />;
  }
  if (sheet === "no-account") {
    return (
      <EmptyState object="mailbox">
        <EmptyStateTitle>{t("documents.noAccount.title")}</EmptyStateTitle>
        <EmptyStateDescription>{t("documents.noAccount.body")}</EmptyStateDescription>
      </EmptyState>
    );
  }
  if (sheet === "error") {
    return (
      <EmptyState object="cabinet">
        <EmptyStateTitle>{t("documents.error.title")}</EmptyStateTitle>
        <EmptyStateDescription>{t("documents.error.body")}</EmptyStateDescription>
      </EmptyState>
    );
  }
  return (
    <EmptyState object="cabinet">
      <EmptyStateTitle>{t("documents.empty.title")}</EmptyStateTitle>
      <EmptyStateDescription>{t("documents.empty.body")}</EmptyStateDescription>
    </EmptyState>
  );
}
