import { Button } from "@pochimail/ui/components/button";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useState } from "react";
import { SettingsLabel, SettingsRow, SettingsSection } from "#renderer/lib/settings-section.tsx";
import { useDeviceLabel } from "#renderer/lib/use-device-label.ts";
import { EraseDialog, SignOutWarning } from "./erase-dialog.tsx";

export function PrivacySection() {
  const t = useT();
  const device = useDeviceLabel();
  const [confirming, setConfirming] = useState(false);
  return (
    <SettingsSection id="settings-privacy" title={t("settings.privacy")}>
      <SettingsRow>
        <SettingsLabel>{t("erase.row", { device })}</SettingsLabel>
        <Button variant="secondary" size="sm" onClick={() => setConfirming(true)}>
          {t("erase.open")}
        </Button>
      </SettingsRow>
      {confirming && (
        <EraseDialog onClose={() => setConfirming(false)}>
          <SignOutWarning />
        </EraseDialog>
      )}
    </SettingsSection>
  );
}
