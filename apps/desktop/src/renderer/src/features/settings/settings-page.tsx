import { Icon } from "@pochimail/ui/components/icon";
import { Masthead, MastheadTitle } from "@pochimail/ui/components/masthead";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import type { ReactNode } from "react";
import { PageBody } from "#renderer/lib/page-body.tsx";
import { SETTINGS_ROW } from "#renderer/lib/settings-row.ts";
import { SettingsSection } from "#renderer/lib/settings-section.tsx";
import { AccountsSection } from "./accounts-section.tsx";
import { AiModelSection } from "./ai-model-section.tsx";
import { LanguageDropdown, ThemeSegments } from "./appearance-controls.tsx";
import { DocumentsSection } from "./documents-section.tsx";
import { NotificationsSection } from "./notifications-section.tsx";
import { PrivacySection } from "./privacy-section.tsx";
import { SettingsColumns, SettingsNav, SettingsNavItem } from "./settings-nav.tsx";

export function SettingsPage({ children }: { children?: ReactNode }) {
  const t = useT();

  return (
    <main className="@container flex w-full flex-col">
      <Masthead universe="settings">
        <MastheadTitle>{t("settings.title")}</MastheadTitle>
      </Masthead>
      <PageBody page="settings">
        <SettingsColumns>
          <SettingsNav aria-label={t("settings.sections")}>
            <SettingsNavItem target="settings-accounts">
              <Icon name="person" />
              {t("settings.accounts")}
            </SettingsNavItem>
            <SettingsNavItem
              target="settings-documents"
              className="hidden group-has-[#settings-documents]/settings:block"
            >
              <Icon name="clip" />
              {t("documents.title")}
            </SettingsNavItem>
            <SettingsNavItem target="settings-notifications">
              <Icon name="alert" />
              {t("settings.notifications")}
            </SettingsNavItem>
            <SettingsNavItem
              target="settings-ai"
              className="hidden group-has-[#settings-ai]/settings:block"
            >
              <Icon name="cpu" />
              {t("settings.ai")}
            </SettingsNavItem>
            <SettingsNavItem target="settings-appearance">
              <Icon name="sun" />
              {t("settings.appearance")}
            </SettingsNavItem>
            <SettingsNavItem target="settings-privacy">
              <Icon name="lock" />
              {t("settings.privacy")}
            </SettingsNavItem>
            <SettingsNavItem
              target="settings-updates"
              className="hidden group-has-[#settings-updates]/settings:block"
            >
              <Icon name="refresh" />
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
                <span className="min-w-48 flex-1 text-body font-medium">
                  {t("appearance.theme")}
                </span>
                <ThemeSegments />
              </li>
              <li className={SETTINGS_ROW}>
                <span className="min-w-48 flex-1 text-body font-medium">
                  {t("appearance.language")}
                </span>
                <LanguageDropdown />
              </li>
            </SettingsSection>
            <PrivacySection />
            {children}
          </div>
        </SettingsColumns>
      </PageBody>
    </main>
  );
}
