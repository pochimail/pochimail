import { Masthead, MastheadTitle } from "@pochimail/ui/components/masthead";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { BellIcon, CpuIcon, PaperclipIcon, RefreshCwIcon, SunIcon, UserIcon } from "lucide-react";
import type { ReactNode } from "react";
import { SETTINGS_ROW } from "#renderer/lib/settings-row.ts";
import { SettingsSection } from "#renderer/lib/settings-section.tsx";
import { AccountsSection } from "./accounts-section.tsx";
import { AiModelSection } from "./ai-model-section.tsx";
import {
  LanguageDropdown,
  MotionSegments,
  ScenesSwitch,
  ThemeSegments,
} from "./appearance-controls.tsx";
import { DocumentsSection } from "./documents-section.tsx";
import { NotificationsSection } from "./notifications-section.tsx";
import { SettingsColumns, SettingsNav, SettingsNavItem } from "./settings-nav.tsx";

export function SettingsPage({ children }: { children?: ReactNode }) {
  const t = useT();

  return (
    <main className="@container flex w-full flex-col">
      <Masthead u="settings">
        <MastheadTitle>{t("settings.title")}</MastheadTitle>
        <p className="m-0 mt-1 text-ui break-words text-muted-foreground">
          {t("settings.description")}
        </p>
      </Masthead>
      <SettingsColumns className="px-5 pt-6 pb-16 @tablet:px-10">
        <SettingsNav aria-label={t("settings.sections")}>
          <SettingsNavItem target="settings-accounts">
            <UserIcon aria-hidden="true" />
            {t("settings.accounts")}
          </SettingsNavItem>
          <SettingsNavItem
            target="settings-documents"
            className="hidden group-has-[#settings-documents]/settings:block"
          >
            <PaperclipIcon aria-hidden="true" />
            {t("documents.title")}
          </SettingsNavItem>
          <SettingsNavItem target="settings-notifications">
            <BellIcon aria-hidden="true" />
            {t("settings.notifications")}
          </SettingsNavItem>
          <SettingsNavItem
            target="settings-ai"
            className="hidden group-has-[#settings-ai]/settings:block"
          >
            <CpuIcon aria-hidden="true" />
            {t("settings.ai")}
          </SettingsNavItem>
          <SettingsNavItem target="settings-appearance">
            <SunIcon aria-hidden="true" />
            {t("settings.appearance")}
          </SettingsNavItem>
          <SettingsNavItem
            target="settings-updates"
            className="hidden group-has-[#settings-updates]/settings:block"
          >
            <RefreshCwIcon aria-hidden="true" />
            {t("settings.updates")}
          </SettingsNavItem>
        </SettingsNav>
        <div className="flex min-w-0 flex-col">
          <AccountsSection />
          <DocumentsSection />
          <NotificationsSection />
          <AiModelSection />
          <SettingsSection id="settings-appearance" title={t("settings.appearance")}>
            <li className={SETTINGS_ROW}>
              <span className="min-w-48 flex-1 text-body font-medium">{t("appearance.theme")}</span>
              <ThemeSegments />
            </li>
            <li className={SETTINGS_ROW}>
              <span className="min-w-48 flex-1 text-body font-medium">
                {t("appearance.language")}
              </span>
              <LanguageDropdown />
            </li>
            <li className={SETTINGS_ROW}>
              <span className="flex min-w-48 flex-1 flex-col gap-0.5">
                <span className="text-body font-medium">{t("appearance.motion")}</span>
                <span className="text-ui text-muted-foreground">{t("appearance.motion.hint")}</span>
              </span>
              <MotionSegments />
            </li>
            <li className={SETTINGS_ROW}>
              <span className="flex min-w-48 flex-1 flex-col gap-0.5">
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
        </div>
      </SettingsColumns>
    </main>
  );
}
