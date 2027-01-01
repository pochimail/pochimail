import { Button } from "@pochimail/ui/components/button";
import { Icon } from "@pochimail/ui/components/icon";
import { Switch } from "@pochimail/ui/components/switch";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { useState } from "react";
import { registrationOf } from "#providers/registry.ts";
import {
  AccountActions,
  AccountGlyph,
  AccountRow,
  AccountText,
  SignedOutGlyph,
  SignedOutRow,
} from "#renderer/lib/account-row.tsx";
import { AddAccountDialog } from "#renderer/lib/add-account-dialog.tsx";
import { logFailure } from "#renderer/lib/log-failure.ts";
import { useNeedsReauth, useReconnect } from "#renderer/lib/needs-reauth.tsx";
import { accountsQuery, syncStatusQuery } from "#renderer/lib/query/account-queries.ts";
import { SETTINGS_ROW } from "#renderer/lib/settings-row.ts";
import { SettingsSection } from "#renderer/lib/settings-section.tsx";
import { useLabelFolders } from "#renderer/lib/use-label-folders.ts";
import { useWorkerClient } from "#renderer/lib/worker-context.tsx";
import type { OutputOf } from "#shared/ipc/contract.ts";
import { RemoveAccountDialog } from "./remove-account-dialog.tsx";

type SettingsAccount = OutputOf<"accounts.list">[number];

function AccountItem({
  account,
  signedOut,
  mailAccessMissing,
  flagsUnread,
}: {
  account: SettingsAccount;
  mailAccessMissing: boolean;
  signedOut: boolean;
  flagsUnread: boolean;
}) {
  const t = useT();
  const client = useWorkerClient();
  const retry = useMutation({
    mutationFn: () => client.call("sync.now", { accountId: account.id }),
    onError: (error) => logFailure("sync.now", error),
  });
  const reconnect = useReconnect();
  const [confirming, setConfirming] = useState(false);
  const provider = registrationOf(account.provider).accountName ?? t("accounts.provider.email");
  // Every sign-in asks for the right to change mail.
  const note = flagsUnread ? t("accounts.flagsUnread") : t("accounts.canChange", { provider });
  const { answers, answer } = useLabelFolders();
  const folders = answers?.[account.id];
  const foldersId = `settings-folders-${account.id}`;
  const Row = signedOut ? SignedOutRow : AccountRow;
  let lost: string | undefined;
  if (signedOut) lost = t(mailAccessMissing ? "connect.mailAccess" : "accounts.needsReauth");
  return (
    <Row>
      {signedOut ? <SignedOutGlyph /> : <AccountGlyph provider={account.provider} />}
      <AccountText address={account.displayName}>{lost ?? note}</AccountText>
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
        {flagsUnread && !signedOut && (
          <Button
            variant="secondary"
            size="sm"
            disabled={retry.isPending}
            aria-label={`${t("error.tryAgain")}: ${account.displayName}`}
            onClick={() => retry.mutate()}
          >
            {t("error.tryAgain")}
          </Button>
        )}
        <Button
          variant="ghost"
          size="sm"
          aria-label={`${t("accounts.remove")}: ${account.displayName}`}
          onClick={() => setConfirming(true)}
        >
          {t("accounts.remove")}
        </Button>
      </AccountActions>
      {folders !== undefined && (
        <span className="col-start-2 col-end-4 flex items-center gap-4">
          <span className="min-w-0 flex-1">
            <span id={foldersId} className="block text-body font-medium">
              {t("accounts.labelFolders")}
            </span>
            <span id={`${foldersId}-hint`} className="block text-ui text-muted-foreground">
              {t("accounts.labelFolders.hint")}
            </span>
          </span>
          <Switch
            checked={folders}
            aria-labelledby={foldersId}
            aria-describedby={`${foldersId}-hint`}
            onCheckedChange={(next) => void answer(account.id, next)}
          />
        </span>
      )}
      {confirming && <RemoveAccountDialog account={account} onClose={() => setConfirming(false)} />}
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
  const ids = (accounts.data ?? []).map((account) => account.id);
  const syncs = useQuery({ ...syncStatusQuery(client, ids), enabled: ids.length > 0 });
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
          mailAccessMissing={needsReauth.some(
            (entry) => entry.accountId === account.id && entry.mailAccessMissing === true,
          )}
          flagsUnread={
            syncs.data?.some((entry) => entry.accountId === account.id && entry.flagsUnread) ??
            false
          }
        />
      ))}
      {(adding || reconnecting !== undefined) && (
        <AddAccountDialog onClose={closeDialog} reconnect={reconnecting} />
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
