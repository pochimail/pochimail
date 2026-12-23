import { EmptyState } from "@pochimail/ui/components/empty-state";
import { NextUp, NextUpStep } from "@pochimail/ui/components/next-up";
import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";

export function ActivityEmpty({ onPlan, t }: { readonly onPlan: () => void; readonly t: T }) {
  return (
    <>
      <EmptyState
        role="status"
        object="ledger"
        title={t("state.emptyActivity.title")}
        description={t("state.emptyActivity.body")}
        action={{ label: t("activity.empty.plan"), onClick: onPlan }}
      />
      <NextUp title={t("activity.next.title")}>
        <NextUpStep
          object="pigeonholes"
          title={t("activity.next.confirm")}
          description={t("activity.next.confirm.detail")}
        />
        <NextUpStep
          object="stamp"
          title={t("activity.next.write")}
          description={t("activity.next.write.detail")}
        />
        <NextUpStep
          object="ledger"
          title={t("activity.next.undo")}
          description={t("activity.next.undo.detail")}
        />
      </NextUp>
    </>
  );
}
