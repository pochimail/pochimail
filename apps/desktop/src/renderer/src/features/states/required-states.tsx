import { Button } from "@pochimail/ui/components/button";
import {
  EmptyState,
  EmptyStateActions,
  EmptyStateTitle,
} from "@pochimail/ui/components/empty-state";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import type { ReactNode } from "react";

type Handler = { onAction: () => void };
type WithSecondary = Handler & { onSecondary: () => void };

function NeedsReconnectState({
  provider,
  onAction,
  onSecondary,
  children,
}: WithSecondary & { provider: string; children?: ReactNode }) {
  const t = useT();
  return (
    <EmptyState role="alert" object="mailbox">
      <EmptyStateTitle>{t("state.reconnect.title", { provider })}</EmptyStateTitle>
      {children}
      <EmptyStateActions>
        <Button onClick={onAction}>{t("state.reconnect.action")}</Button>
        <Button variant="ghost" className="text-muted-foreground" onClick={onSecondary}>
          {t("state.reconnect.remove")}
        </Button>
      </EmptyStateActions>
    </EmptyState>
  );
}

export { NeedsReconnectState };
