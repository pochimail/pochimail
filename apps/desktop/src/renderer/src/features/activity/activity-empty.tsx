import { EmptyState } from "@pochimail/ui/components/empty-state";
import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";

export function ActivityEmpty({ onPlan, t }: { readonly onPlan: () => void; readonly t: T }) {
  return (
    <EmptyState
      role="status"
      object="ledger"
      title={t("state.emptyActivity.title")}
      description={t("state.emptyActivity.body")}
      action={{ label: t("activity.empty.plan"), onClick: onPlan }}
    />
  );
}
