import { EmptyState } from "@pochimail/ui/components/empty-state";
import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";
import type { OverviewView } from "./overview-state.ts";

export function NoFiguresState({
  view,
  t,
  onRetry,
  onConnect,
}: {
  view: OverviewView;
  t: T;
  onRetry: () => void;
  onConnect: () => void;
}) {
  const copy = {
    error: {
      title: t("overview.worker.unavailable"),
      action: { label: t("overview.retry"), onClick: onRetry },
    },
    empty: {
      title: t("overview.empty.title"),
      description: t("overview.empty.description"),
      action: { label: t("overview.empty.action"), onClick: onConnect },
    },
    syncing: {
      title: t("overview.syncing.title"),
      description: t("overview.syncing.description"),
    },
  } as const;
  if (view !== "error" && view !== "empty" && view !== "syncing") return null;
  return <EmptyState {...copy[view]} />;
}
