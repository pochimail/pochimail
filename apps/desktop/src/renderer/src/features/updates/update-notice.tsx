import { toast } from "@pochimail/ui/components/sonner";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useEffect } from "react";
import { logFailure } from "#renderer/lib/log-failure.ts";
import { useUpdates } from "./updates-context.tsx";

export function UpdateNotice() {
  const updates = useUpdates();
  const t = useT();

  useEffect(() => {
    if (updates === null) return;
    const announce = async (): Promise<void> => {
      const version = await updates.announcement().catch((error: unknown) => {
        logFailure("update.announcement", error);
        return null;
      });
      if (version === null) return;
      const remember = (): void =>
        void updates.dismiss(version).catch((error) => logFailure("update.dismiss", error));
      toast(t("update.available", { version }), {
        duration: Number.POSITIVE_INFINITY,
        closeButton: true,
        onDismiss: remember,
        action: {
          label: t("update.download"),
          onClick: () => {
            void updates.download().catch((error) => logFailure("update.download", error));
            remember();
          },
        },
      });
    };
    void announce();
    return updates.onChanged(() => void announce());
  }, [updates, t]);

  return null;
}
