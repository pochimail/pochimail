import { Button } from "@pochimail/ui/components/button";
import { Masthead, MastheadTitle, ScenesProvider } from "@pochimail/ui/components/masthead";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { PaperclipIcon, PlusIcon, UserIcon } from "lucide-react";
import type * as React from "react";
import {
  AccountActions,
  AccountGlyph,
  AccountRow,
  AccountText,
  SignedOutGlyph,
  SignedOutRow,
} from "#renderer/lib/account-row.tsx";
import { FolderControl } from "#renderer/lib/folder-control.tsx";
import { SETTINGS_ROW } from "#renderer/lib/settings-row.ts";
import { SettingsSection } from "#renderer/lib/settings-section.tsx";
import { SettingsColumns, SettingsNav, SettingsNavItem } from "./settings-nav.tsx";

type Account = { id: string; provider: "google" | "microsoft"; address: string; signedOut?: true };

const TWO: Account[] = [
  { id: "a1", provider: "google", address: "me@example.com" },
  { id: "a2", provider: "microsoft", address: "me@work.example" },
];
const SIGNED_OUT: Account[] = [TWO[0] as Account, { ...(TWO[1] as Account), signedOut: true }];
const SIX: Account[] = [
  {
    id: "l1",
    provider: "google",
    address: "family.receipts.and.subscriptions.for.the.whole.household@example.com",
  },
  {
    id: "l2",
    provider: "microsoft",
    address: "accounts-payable-department@long-company-name-international.example",
    signedOut: true,
  },
  ...TWO,
  { id: "l5", provider: "google", address: "old-address-from-school@example.net" },
  { id: "l6", provider: "google", address: "shop@example.org" },
];
const LONG_PATH =
  "/Volumes/Shared drives/Household administration and paperwork/Finance/Invoices and receipts from utility companies/2026";
const noop = () => {};

function Page({
  accounts,
  failed = false,
  folder = "/Users/me/Documents/Pochimail",
}: {
  readonly accounts: Account[];
  readonly failed?: boolean;
  readonly folder?: string | null;
}) {
  const t = useT();
  return (
    <main className="@container flex w-full flex-col bg-card">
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
          <SettingsNavItem target="settings-documents">
            <PaperclipIcon aria-hidden="true" />
            {t("documents.title")}
          </SettingsNavItem>
        </SettingsNav>
        <div className="flex min-w-0 flex-col">
          <SettingsSection
            id="settings-accounts"
            title={t("settings.accounts")}
            action={
              <Button variant="secondary" size="sm" onClick={noop}>
                <PlusIcon aria-hidden="true" />
                {t("switcher.add")}
              </Button>
            }
          >
            {accounts.map((account) => {
              const provider = t(`accounts.provider.${account.provider}`);
              const Row = account.signedOut ? SignedOutRow : AccountRow;
              return (
                <Row key={account.id}>
                  {account.signedOut ? (
                    <SignedOutGlyph />
                  ) : (
                    <AccountGlyph provider={account.provider} />
                  )}
                  <AccountText address={account.address}>
                    {account.signedOut ? t("accounts.needsReauth", { provider }) : provider}
                  </AccountText>
                  <AccountActions>
                    {account.signedOut && (
                      <Button size="sm" onClick={noop}>
                        {t("accounts.reconnect")}
                      </Button>
                    )}
                    <Button
                      variant={account.signedOut ? "ghost" : "secondary"}
                      size="sm"
                      onClick={noop}
                    >
                      {t("accounts.remove")}
                    </Button>
                  </AccountActions>
                </Row>
              );
            })}
            {failed && (
              <li role="alert" className={SETTINGS_ROW}>
                <span className="min-w-48 flex-1 text-body font-medium">
                  {t("shell.error.title")}
                </span>
                <Button variant="secondary" size="sm" onClick={noop}>
                  {t("error.tryAgain")}
                </Button>
              </li>
            )}
          </SettingsSection>
          <SettingsSection id="settings-documents" title={t("documents.title")}>
            <li className={SETTINGS_ROW}>
              <FolderControl folder={folder} failed={false} busy={false} onChoose={noop} t={t} />
            </li>
          </SettingsSection>
        </div>
      </SettingsColumns>
    </main>
  );
}

const of = (props: React.ComponentProps<typeof Page>) => ({ render: () => <Page {...props} /> });

export default {
  title: "Screens/Settings",
  parameters: { layout: "fullscreen" },
  decorators: [
    (Story: () => React.ReactElement) => (
      <div className="w-full max-w-300">
        <Story />
      </div>
    ),
  ],
};

export const Populated = of({ accounts: TWO });
export const SignedOut = of({ accounts: SIGNED_OUT });
export const RefreshFailed = of({ accounts: TWO, failed: true });
export const Failed = of({ accounts: [], failed: true });
export const NoFolder = of({ accounts: TWO, folder: null });
export const Extreme = of({ accounts: SIX, folder: LONG_PATH });
export const Narrow = {
  ...Extreme,
  decorators: [
    (Story: () => React.ReactElement) => (
      <div className="w-180">
        <Story />
      </div>
    ),
  ],
};
export const Phone = {
  ...Extreme,
  decorators: [
    (Story: () => React.ReactElement) => (
      <div className="w-93.75">
        <Story />
      </div>
    ),
  ],
};
export const ScenesOff = {
  ...Populated,
  decorators: [
    (Story: () => React.ReactElement) => (
      <ScenesProvider scenes={false}>
        <Story />
      </ScenesProvider>
    ),
  ],
};
