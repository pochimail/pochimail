import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { ErrorScreen } from "#renderer/lib/error-screen.tsx";
import { useDeviceLabel } from "#renderer/lib/use-device-label.ts";

export function BlockedStep({ onRetry }: { onRetry: () => void }) {
  const t = useT();
  const device = useDeviceLabel();
  return (
    <div className="fixed inset-0 z-50 overflow-auto bg-background">
      <ErrorScreen
        title={t("storage.blocked.title")}
        description={t("storage.blocked.description", { device })}
        details={t("storage.blocked.details")}
        onRetry={onRetry}
      />
    </div>
  );
}
