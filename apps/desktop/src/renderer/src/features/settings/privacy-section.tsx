import { Button } from "@pochimail/ui/components/button";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useState } from "react";
import { SETTINGS_ROW } from "#renderer/lib/settings-row.ts";
import { SettingsSection } from "#renderer/lib/settings-section.tsx";
import { useDeviceLabel } from "#renderer/lib/use-device-label.ts";
import { EraseDialog } from "./erase-dialog.tsx";

export function PrivacySection() {
  const t = useT();
  const device = useDeviceLabel();
  const [confirming, setConfirming] = useState(false);
  return (
    <SettingsSection id="settings-privacy" title={t("settings.privacy")}>
      <li className={SETTINGS_ROW}>
        <span className="min-w-48 flex-1 text-body font-medium">{t("erase.row", { device })}</span>
        <Button variant="secondary" size="sm" onClick={() => setConfirming(true)}>
          {t("erase.open")}
        </Button>
      </li>
      {confirming && <EraseDialog onClose={() => setConfirming(false)} />}
    </SettingsSection>
  );
}
