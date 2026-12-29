import { Button } from "@pochimail/ui/components/button";
import {
  EmptyState,
  EmptyStateActions,
  EmptyStateTitle,
} from "@pochimail/ui/components/empty-state";
import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";
import type { ReactNode } from "react";

export function ReadSlot({
  ready,
  failed,
  retry,
  t,
}: {
  readonly ready: ReactNode | undefined;
  readonly failed: boolean;
  readonly retry: () => void;
  readonly t: T;
}) {
  if (ready !== undefined) return ready;
  return failed ? (
    <EmptyState object="door">
      <EmptyStateTitle>{t("overview.worker.unavailable")}</EmptyStateTitle>
      <EmptyStateActions>
        <Button onClick={retry}>{t("overview.retry")}</Button>
      </EmptyStateActions>
    </EmptyState>
  ) : null;
}
