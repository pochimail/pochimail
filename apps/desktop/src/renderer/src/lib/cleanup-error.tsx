import { Button } from "@pochimail/ui/components/button";
import {
  EmptyState,
  EmptyStateActions,
  EmptyStateTitle,
} from "@pochimail/ui/components/empty-state";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";

export function CleanupError({ onRetry }: { readonly onRetry: () => void }) {
  const t = useT();
  return (
    <EmptyState role="alert" object="pigeonholes">
      <EmptyStateTitle>{t("cleanup.error")}</EmptyStateTitle>
      <EmptyStateActions>
        <Button onClick={onRetry}>{t("overview.retry")}</Button>
      </EmptyStateActions>
    </EmptyState>
  );
}
