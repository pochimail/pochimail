import { EmptyState } from "@pochimail/ui/components/empty-state";
import { NextUp, NextUpNow, NextUpStep } from "@pochimail/ui/components/next-up";
import { Skeleton } from "@pochimail/ui/components/skeleton";
import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";
import type { Sheet } from "./documents-view.ts";

const KIND_SLOTS = ["invoice", "payslip", "id", "contract", "ticket", "other"] as const;
const ROW_SLOTS = ["first", "second", "third"] as const;

function LoadingSheet({ t }: { readonly t: T }) {
  return (
    <div role="status" aria-label={t("documents.loading")} className="flex flex-col gap-6">
      <div className="grid grid-cols-6 gap-3 @max-desktop:grid-cols-3 @max-compact:grid-cols-1">
        {KIND_SLOTS.map((slot) => (
          <Skeleton key={slot} className="h-28 @max-compact:h-12" />
        ))}
      </div>
      <div className="flex flex-col gap-3">
        {ROW_SLOTS.map((slot) => (
          <Skeleton key={slot} className="h-16" />
        ))}
      </div>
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
  const empty = {
    "no-account": {
      object: "mailbox",
      title: t("documents.noAccount.title"),
      description: t("documents.noAccount.body"),
    },
    error: {
      object: "cabinet",
      title: t("documents.empty.title"),
      description: t("documents.error.body"),
    },
    empty: {
      object: "cabinet",
      title: t("documents.empty.title"),
      description: t("documents.empty.body"),
    },
  } as const;
  return <EmptyState {...empty[sheet]} />;
}
