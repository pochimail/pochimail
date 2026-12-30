import { Button } from "@pochimail/ui/components/button";
import { Icon } from "@pochimail/ui/components/icon";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import type { MessageKey } from "@pochimail/ui/i18n/messages.ts";
import { useQuery } from "@tanstack/react-query";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { useState } from "react";
import {
  AccountActions,
  AccountGlyph,
  AccountRow,
  AccountText,
  SignedOutGlyph,
  SignedOutRow,
} from "#renderer/lib/account-row.tsx";
import { AddAccountDialog } from "#renderer/lib/add-account-dialog.tsx";
import { useNeedsReauth, useReconnect } from "#renderer/lib/needs-reauth.tsx";
import { accountsQuery } from "#renderer/lib/query/account-queries.ts";
import { SETTINGS_ROW } from "#renderer/lib/settings-row.ts";
import { SettingsSection } from "#renderer/lib/settings-section.tsx";
import { useWorkerClient } from "#renderer/lib/worker-context.tsx";
import type { OutputOf } from "#shared/ipc/contract.ts";
import { RemoveAccountDialog } from "./remove-account-dialog.tsx";

type SettingsAccount = OutputOf<"accounts.list">[number];

const PROVIDER_LABELS: Record<SettingsAccount["provider"], MessageKey> = {
  google: "accounts.provider.google",
  microsoft: "accounts.provider.microsoft",
  imap: "accounts.provider.imap",
};

const PERMISSIONS: Partial<Record<SettingsAccount["provider"], MessageKey>> = {
  microsoft: "accounts.outlook.canChange",
  imap: "accounts.imap.canChange",
};

function AccountItem({ account, signedOut }: { account: SettingsAccount; signedOut: boolean }) {
  const t = useT();
  const reconnect = useReconnect();
  const [confirming, setConfirming] = useState(false);
  const provider = t(PROVIDER_LABELS[account.provider]);
  // Every sign-in asks for the right to change mail.
  const permission = PERMISSIONS[account.provider];
  const { service } = account;
  const canChange = service
    ? t("accounts.service.canChange", { service })
    : permission && t(permission);
  const Row = signedOut ? SignedOutRow : AccountRow;
  return (
    <Row>
      {signedOut ? <SignedOutGlyph /> : <AccountGlyph provider={account.provider} />}
      <AccountText address={account.displayName}>
        {signedOut ? t("accounts.needsReauth") : canChange}
      </AccountText>
      <AccountActions>
        {signedOut && (
          <Button
            size="sm"
            aria-label={`${t("accounts.reconnect")}: ${account.displayName}`}
            onClick={() => void reconnect(account.id)}
          >
            {t("accounts.reconnect")}
          </Button>
        )}
        <Button
          variant={signedOut ? "ghost" : "secondary"}
          size="sm"
          aria-label={`${t("accounts.remove")}: ${account.displayName}`}
          onClick={() => setConfirming(true)}
        >
          {t("accounts.remove")}
        </Button>
      </AccountActions>
      {confirming && (
        <RemoveAccountDialog
          account={account}
          provider={provider}
          onClose={() => setConfirming(false)}
        />
      )}
    </Row>
  );
}

export function AccountsSection() {
  const client = useWorkerClient();
  const t = useT();
  const search = useSearch({ strict: false });
  const navigate = useNavigate();
  const [adding, setAdding] = useState(search.add === true);
  const needsReauth = useNeedsReauth();
  const accounts = useQuery(accountsQuery(client));
  const reconnecting = accounts.data?.find((account) => account.id === search.reconnect);
  const closeDialog = () => {
    setAdding(false);
    if (search.reconnect !== undefined)
      void navigate({ to: ".", search: ({ reconnect: _done, ...rest }) => rest, replace: true });
  };
  return (
    <SettingsSection
      id="settings-accounts"
      title={t("settings.accounts")}
      action={
        <Button variant="secondary" size="sm" onClick={() => setAdding(true)}>
          <Icon name="plus" />
          {t("switcher.add")}
        </Button>
      }
    >
      {(accounts.data ?? []).map((account) => (
        <AccountItem
          key={account.id}
          account={account}
          signedOut={needsReauth.some((entry) => entry.accountId === account.id)}
        />
      ))}
      {(adding || reconnecting !== undefined) && (
        <AddAccountDialog onClose={closeDialog} reconnect={reconnecting?.displayName} />
      )}
      {accounts.isError && (
        <li role="alert" className={SETTINGS_ROW}>
          <span className="min-w-48 flex-1 text-body font-medium">{t("shell.error.title")}</span>
          <Button variant="secondary" size="sm" onClick={() => void accounts.refetch()}>
            {t("error.tryAgain")}
          </Button>
        </li>
      )}
    </SettingsSection>
  );
}
