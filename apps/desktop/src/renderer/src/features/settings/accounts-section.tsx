import { registrationOf } from "@pochimail/providers/registry";
import { Button } from "@pochimail/ui/components/button";
import { Icon } from "@pochimail/ui/components/icon";
import { Switch } from "@pochimail/ui/components/switch";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useMutation, useQuery } from "@tanstack/react-query";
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
import { reconnectNote } from "#renderer/lib/failure-words.ts";
import { logFailure } from "#renderer/lib/log-failure.ts";
import { useNeedsReauth, useReconnect } from "#renderer/lib/needs-reauth.tsx";
import { accountsQuery, syncStatusQuery } from "#renderer/lib/query/account-queries.ts";
import { FirstReadDialog } from "#renderer/lib/read-depth/first-read-dialog.tsx";
import { FurtherBackDialog } from "#renderer/lib/read-depth/further-back-dialog.tsx";
import type { SignInLoss } from "#renderer/lib/scan-failure.ts";
import { SETTINGS_ROW } from "#renderer/lib/settings-row.ts";
import { SettingsSection } from "#renderer/lib/settings-section.tsx";
import { useLabelFolders } from "#renderer/lib/use-label-folders.ts";
import { useReadingAccounts } from "#renderer/lib/use-reading-accounts.ts";
import { useWorkerClient } from "#renderer/lib/worker-context.tsx";
import type { OutputOf } from "#shared/ipc/contract.ts";
import { RemoveAccountDialog } from "./remove-account-dialog.tsx";

type SettingsAccount = OutputOf<"accounts.list">[number];

function LabelFolders({ accountId }: { accountId: string }) {
  const t = useT();
  const { answers, answer } = useLabelFolders();
  const folders = answers?.[accountId];
  const foldersId = `settings-folders-${accountId}`;
  if (folders === undefined) return null;
  return (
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
        onCheckedChange={(next) => void answer(accountId, next)}
      />
    </span>
  );
}

function RemoveAccount({ account }: { account: SettingsAccount }) {
  const t = useT();
  const [confirming, setConfirming] = useState(false);
  return (
    <>
      <Button
        variant="ghost"
        size="sm"
        aria-label={`${t("accounts.remove")}: ${account.displayName}`}
        onClick={() => setConfirming(true)}
      >
        {t("accounts.remove")}
      </Button>
      {confirming && <RemoveAccountDialog account={account} onClose={() => setConfirming(false)} />}
    </>
  );
}

/** Reading further back, or for the first time, once no read is under way. */
function ReadDepthAction({ account }: { account: SettingsAccount }) {
  const t = useT();
  const entry = useReadingAccounts()?.find(({ accountId }) => accountId === account.id);
  const [asking, setAsking] = useState(false);
  const first = entry?.state === "waiting";
  const further = entry?.state === "read" && entry.since !== null;
  return (
    <>
      {first || further ? (
        <Button
          variant="ghost"
          size="sm"
          aria-label={`${t(first ? "setup.start" : "readDepth.further")}: ${account.displayName}`}
          onClick={() => setAsking(true)}
        >
          {t(first ? "setup.start" : "readDepth.further")}
        </Button>
      ) : null}
      {asking && first ? (
        <FirstReadDialog
          accountId={account.id}
          onClose={() => setAsking(false)}
          onStarted={() => setAsking(false)}
        />
      ) : null}
      {asking && !first ? (
        <FurtherBackDialog accountId={account.id} onClose={() => setAsking(false)} />
      ) : null}
    </>
  );
}

function SignedOutAccount({ account, reason }: { account: SettingsAccount; reason: SignInLoss }) {
  const t = useT();
  const reconnect = useReconnect();
  return (
    <SignedOutRow>
      <SignedOutGlyph />
      <AccountText address={account.displayName}>
        {reconnectNote(reason, t) ?? t("accounts.needsReauth")}
      </AccountText>
      <AccountActions>
        <Button
          size="sm"
          aria-label={`${t("accounts.reconnect")}: ${account.displayName}`}
          onClick={() => void reconnect(account.id)}
        >
          {t("accounts.reconnect")}
        </Button>
        <RemoveAccount account={account} />
      </AccountActions>
      <LabelFolders accountId={account.id} />
    </SignedOutRow>
  );
}

function SignedInAccount({ account }: { account: SettingsAccount }) {
  const t = useT();
  const client = useWorkerClient();
  const retry = useMutation({
    mutationFn: () => client.call("sync.now", { accountId: account.id }),
    onError: (error) => logFailure("sync.now", error),
  });
  const sync = useQuery(syncStatusQuery(client, [account.id]));
  const flagsUnread =
    sync.data?.some((entry) => entry.accountId === account.id && entry.flagsUnread) ?? false;
  const provider = registrationOf(account.provider).accountName ?? t("accounts.provider.email");
  // Every sign-in asks for the right to change mail.
  const note = flagsUnread ? t("accounts.flagsUnread") : t("accounts.canChange", { provider });
  return (
    <AccountRow>
      <AccountGlyph provider={account.provider} />
      <AccountText address={account.displayName}>{note}</AccountText>
      <AccountActions>
        {flagsUnread && (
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
        <ReadDepthAction account={account} />
        <RemoveAccount account={account} />
      </AccountActions>
      <LabelFolders accountId={account.id} />
    </AccountRow>
  );
}

function AccountItem({ account }: { account: SettingsAccount }) {
  const lost = useNeedsReauth().find((entry) => entry.accountId === account.id);
  return lost === undefined ? (
    <SignedInAccount account={account} />
  ) : (
    <SignedOutAccount account={account} reason={lost.reason} />
  );
}

export function AccountsSection() {
  const client = useWorkerClient();
  const t = useT();
  const search = useSearch({ strict: false });
  const navigate = useNavigate();
  const [adding, setAdding] = useState(search.add === true);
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
        <AccountItem key={account.id} account={account} />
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
