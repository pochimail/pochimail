import { Button } from "@pochimail/ui/components/button";
import {
  EmptyState,
  EmptyStateActions,
  EmptyStateTitle,
} from "@pochimail/ui/components/empty-state";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";

/** A panel has no banner: its one line, and the retry when a read failed, sit in its body. */
export function PanelState({
  line,
  onRetry,
}: {
  readonly line: string;
  readonly onRetry?: () => void;
}) {
  const t = useT();
  return (
    <EmptyState role={onRetry === undefined ? "status" : "alert"} object="pigeonholes">
      <EmptyStateTitle>{line}</EmptyStateTitle>
      {onRetry !== undefined && (
        <EmptyStateActions>
          <Button onClick={onRetry}>{t("overview.retry")}</Button>
        </EmptyStateActions>
      )}
    </EmptyState>
  );
}
