import { Button } from "@pochimail/ui/components/button";
import {
  EmptyState,
  EmptyStateActions,
  EmptyStateTitle,
} from "@pochimail/ui/components/empty-state";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";

export function EmptyCategoryState({
  onAction,
  className,
}: {
  onAction: () => void;
  className?: string;
}) {
  const t = useT();
  return (
    <EmptyState className={className} role="status" object="pigeonholes">
      <EmptyStateTitle>{t("state.emptyCategory.title")}</EmptyStateTitle>
      <EmptyStateActions>
        <Button onClick={onAction}>{t("action.backToOverview")}</Button>
      </EmptyStateActions>
    </EmptyState>
  );
}
