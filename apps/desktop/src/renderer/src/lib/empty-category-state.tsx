import { Button } from "@pochimail/ui/components/button";
import {
  EmptyState,
  EmptyStateActions,
  EmptyStateTitle,
} from "@pochimail/ui/components/empty-state";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useNavigate } from "@tanstack/react-router";

export function EmptyCategoryState({ className }: { className?: string }) {
  const t = useT();
  const navigate = useNavigate();
  return (
    <EmptyState className={className} role="status" object="pigeonholes">
      <EmptyStateTitle>{t("state.emptyCategory.title")}</EmptyStateTitle>
      <EmptyStateActions>
        <Button onClick={() => void navigate({ to: "/overview" })}>
          {t("action.backToOverview")}
        </Button>
      </EmptyStateActions>
    </EmptyState>
  );
}
