import { EmptyState } from "@pochimail/ui/components/empty-state";
import { Skeleton } from "@pochimail/ui/components/skeleton";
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
    <EmptyState
      object="door"
      title={t("overview.worker.unavailable")}
      action={{ label: t("overview.retry"), onClick: retry }}
    />
  ) : (
    <div role="status" aria-label={t("overview.loading")} className="flex flex-col gap-3">
      <Skeleton className="h-16" />
      <Skeleton className="h-40" />
    </div>
  );
}
