import { EmptyState } from "@pochimail/ui/components/empty-state";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";

type Handler = { onAction: () => void };
type WithSecondary = Handler & { onSecondary: () => void };

function NeedsReconnectState({
  provider,
  onAction,
  onSecondary,
}: WithSecondary & { provider: string }) {
  const t = useT();
  return (
    <EmptyState
      role="alert"
      object="mailbox"
      title={t("state.reconnect.title", { provider })}
      action={{ label: t("state.reconnect.action"), onClick: onAction }}
      secondaryAction={{ label: t("state.reconnect.remove"), onClick: onSecondary }}
    />
  );
}

export { NeedsReconnectState };
