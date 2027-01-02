import { Button } from "@pochimail/ui/components/button";
import {
  EmptyState,
  EmptyStateActions,
  EmptyStateTitle,
} from "@pochimail/ui/components/empty-state";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";

export function ReadFailed({ onRetry }: { readonly onRetry: () => void }) {
  const t = useT();
  return (
    <EmptyState object="door">
      <EmptyStateTitle>{t("overview.worker.unavailable")}</EmptyStateTitle>
      <EmptyStateActions>
        <Button onClick={onRetry}>{t("overview.retry")}</Button>
      </EmptyStateActions>
    </EmptyState>
  );
}
