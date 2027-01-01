import { Button } from "@pochimail/ui/components/button";
import {
  EmptyState,
  EmptyStateActions,
  EmptyStateDescription,
  EmptyStateTitle,
} from "@pochimail/ui/components/empty-state";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";

type Handler = { onAction: () => void };
type WithSecondary = Handler & { onSecondary: () => void };

function NeedsReconnectState({
  provider,
  onAction,
  onSecondary,
  sessionSignIn = false,
  mailAccessMissing = false,
}: WithSecondary & { provider: string; sessionSignIn?: boolean; mailAccessMissing?: boolean }) {
  const t = useT();
  return (
    <EmptyState role="alert" object="mailbox">
      <EmptyStateTitle>{t("state.reconnect.title", { provider })}</EmptyStateTitle>
      {mailAccessMissing && (
        <EmptyStateDescription>{t("connect.mailAccess")}</EmptyStateDescription>
      )}
      {sessionSignIn && <EmptyStateDescription>{t("signIn.eachLaunch")}</EmptyStateDescription>}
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
