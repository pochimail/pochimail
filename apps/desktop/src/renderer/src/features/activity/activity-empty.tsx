import { EmptyState, EmptyStateTitle } from "@pochimail/ui/components/empty-state";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";

export function ActivityEmpty() {
  const t = useT();
  return (
    <EmptyState object="ledger">
      <EmptyStateTitle>{t("state.emptyActivity.body")}</EmptyStateTitle>
    </EmptyState>
  );
}
