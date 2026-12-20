import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import type { ReactNode } from "react";
import { PAGE_MAIN_CLASS, PageHeading } from "#renderer/lib/screen-heading.tsx";
import { SETTINGS_ROW } from "#renderer/lib/settings-row.ts";
import { AccountsSection } from "./accounts-section.tsx";
import { AiModelSection } from "./ai-model-section.tsx";
import {
  LanguageDropdown,
  MotionSegments,
  ScenesSwitch,
  ThemeSegments,
} from "./appearance-controls.tsx";
import { NotificationsSection } from "./notifications-section.tsx";
import { SettingsSection } from "./settings-section.tsx";

export function SettingsPage({ children }: { children?: ReactNode }) {
  const t = useT();

  return (
    <main className={PAGE_MAIN_CLASS}>
      <PageHeading title={t("settings.title")} note={t("settings.description")} />

      <AccountsSection />

      <NotificationsSection />

      <AiModelSection />

      <SettingsSection id="settings-appearance" title={t("settings.appearance")}>
        <li className={SETTINGS_ROW}>
          <span className="flex-1 text-body font-medium">{t("appearance.theme")}</span>
          <ThemeSegments />
        </li>
        <li className={SETTINGS_ROW}>
          <span className="flex-1 text-body font-medium">{t("appearance.language")}</span>
          <LanguageDropdown />
        </li>
        <li className={SETTINGS_ROW}>
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="text-body font-medium">{t("appearance.motion")}</span>
            <span className="text-ui text-muted-foreground">{t("appearance.motion.hint")}</span>
          </span>
          <MotionSegments />
        </li>
        <li className={SETTINGS_ROW}>
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span id="settings-scenes-label" className="text-body font-medium">
              {t("appearance.scenes")}
            </span>
            <span id="settings-scenes-hint" className="text-ui text-muted-foreground">
              {t("appearance.scenes.hint")}
            </span>
          </span>
          <ScenesSwitch
            aria-labelledby="settings-scenes-label"
            aria-describedby="settings-scenes-hint"
          />
        </li>
      </SettingsSection>

      {children}
    </main>
  );
}
