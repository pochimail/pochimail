import { EmptyState } from "@pochimail/ui/components/empty-state";
import { NextUp, NextUpNow, NextUpStep } from "@pochimail/ui/components/next-up";
import { Skeleton } from "@pochimail/ui/components/skeleton";
import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";
import type { Sheet } from "./documents-view.ts";
import { IssuerRowsLoading } from "./issuer-section.tsx";

const KIND_SLOTS = ["invoice", "payslip", "id", "contract", "ticket", "other"] as const;

function LoadingSheet({ t }: { readonly t: T }) {
  return (
    <div role="status" aria-label={t("documents.loading")} className="flex flex-col gap-6">
      <div className="grid grid-cols-6 gap-3 @max-scene:grid-cols-3 @max-compact:grid-cols-1">
        {KIND_SLOTS.map((slot) => (
          <Skeleton key={slot} className="h-28 @max-compact:h-12" />
        ))}
      </div>
      <IssuerRowsLoading />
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
      <NextUpStep
        object="cabinet"
        title={t("documents.next.issuers.title")}
        description={t("documents.next.issuers.body")}
      />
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
      <EmptyState
        object="mailbox"
        title={t("documents.noAccount.title")}
        description={t("documents.noAccount.body")}
      />
    );
  }
  if (sheet === "error") {
    return (
      <EmptyState
        object="cabinet"
        title={t("documents.error.title")}
        description={t("documents.error.body")}
      />
    );
  }
  return (
    <EmptyState
      object="cabinet"
      title={t("documents.empty.title")}
      description={t("documents.empty.body")}
    />
  );
}
