import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { ErrorScreen } from "#renderer/lib/error-screen.tsx";

/** Nothing the person can type fixes this: say so in plain words, offer to try again, keep the cause behind a toggle. */
export function BlockedStep({ onRetry }: { onRetry: () => void }) {
  const t = useT();
  return (
    <div className="fixed inset-0 z-50 overflow-auto bg-background">
      <ErrorScreen
        title={t("storage.blocked.title")}
        description={t("storage.blocked.description")}
        details={t("storage.blocked.details")}
        onRetry={onRetry}
      />
    </div>
  );
}
