import { EmptyState } from "@pochimail/ui/components/empty-state";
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
    <EmptyState
      className={className}
      role="status"
      object="pigeonholes"
      title={t("state.emptyCategory.title")}
      action={{ label: t("action.backToOverview"), onClick: onAction }}
    />
  );
}
