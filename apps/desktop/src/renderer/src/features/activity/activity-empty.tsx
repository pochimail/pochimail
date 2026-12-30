import { Button } from "@pochimail/ui/components/button";
import {
  EmptyState,
  EmptyStateActions,
  EmptyStateDescription,
  EmptyStateTitle,
} from "@pochimail/ui/components/empty-state";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";

export function ActivityEmpty({ onPlan }: { readonly onPlan: () => void }) {
  const t = useT();
  return (
    <EmptyState role="status" object="ledger">
      <EmptyStateTitle>{t("state.emptyActivity.title")}</EmptyStateTitle>
      <EmptyStateDescription>{t("state.emptyActivity.body")}</EmptyStateDescription>
      <EmptyStateActions>
        <Button onClick={onPlan}>{t("activity.empty.plan")}</Button>
      </EmptyStateActions>
    </EmptyState>
  );
}
