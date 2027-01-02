import { ANY_SERVER } from "@pochimail/providers/registry";
import { Button } from "@pochimail/ui/components/button";
import { Dialog, DialogContent } from "@pochimail/ui/components/dialog";
import { Icon } from "@pochimail/ui/components/icon";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { ObjectIcon } from "@pochimail/ui/illustrations/object-icon";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { type ReactNode, useState } from "react";
import { AccountRow, AccountStateRow } from "#renderer/lib/account-row.tsx";
import { ConnectChoices, WaitingState } from "#renderer/lib/connect-choices.tsx";
import { AccountDialogHead, PasswordSignIn } from "#renderer/lib/password-dialog.tsx";
import type { PasswordChoice } from "#renderer/lib/password-form.tsx";
import { ProviderIcon } from "#renderer/lib/provider-icon.tsx";
import { passwordServerQuery } from "#renderer/lib/query/account-queries.ts";
import { type ProblemKey, useConnectAccount, vendorOf } from "#renderer/lib/use-connect-account.ts";
import { useSelectedAccounts } from "#renderer/lib/use-selected-accounts.ts";
import { useWorkerClient } from "#renderer/lib/worker-context.tsx";

const problemSays = (problem: ProblemKey) =>
  problem === "connect.cancelled" ? "state.signInCancelled.body" : problem;

function Notice({
  mark = <Icon name="warn" className="size-4 text-warning-ink" />,
  children,
}: {
  readonly mark?: ReactNode;
  readonly children: ReactNode;
}) {
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl bg-muted px-4 py-3 text-ui"
    >
      {mark}
      {children}
    </div>
  );
}

function ConnectedList() {
  const t = useT();
  const { accounts, list } = useSelectedAccounts();
  return (
    <section aria-labelledby="add-account-connected" className="min-w-0">
      <h3
        id="add-account-connected"
        className="m-0 text-overline font-semibold text-muted-foreground"
      >
        {t("connect.connected")}
      </h3>
      <ul className="m-0 mt-1 list-none p-0">
        {list.map((account) => (
          <AccountStateRow key={account.id} account={account} />
        ))}
        {accounts.isError && (
          <AccountRow role="alert">
            <span />
            <span className="text-body font-medium">{t("shell.error.title")}</span>
            <Button variant="secondary" size="sm" onClick={() => void accounts.refetch()}>
              {t("error.tryAgain")}
            </Button>
          </AccountRow>
        )}
      </ul>
    </section>
  );
}

/** The provider whose form is open; a reconnect starts from the server the account uses. */
function usePasswordChoice(reconnect: string | undefined) {
  const [picked, setPicked] = useState<PasswordChoice>();
  const stored = useQuery({
    ...passwordServerQuery(useWorkerClient(), reconnect ?? ""),
    enabled: reconnect !== undefined,
  });
  const found = stored.isPending ? undefined : (stored.data?.provider ?? ANY_SERVER.id);
  return {
    choice: reconnect === undefined ? picked : found,
    server: stored.data?.server ?? undefined,
    adding: reconnect === undefined && picked === undefined,
    setPicked,
  };
}

export function AddAccountDialog({
  onClose,
  reconnect,
}: {
  readonly onClose: () => void;
  /** An account with a password: the form opens to take its password again. */
  readonly reconnect?: { readonly id: string; readonly displayName: string } | undefined;
}) {
  const t = useT();
  const navigate = useNavigate();
  const { list } = useSelectedAccounts();
  const connect = useConnectAccount(async ({ outcome }) => {
    if (outcome.status !== "connected") return;
    onClose();
    await navigate({ to: "/overview", search: { account: outcome.accountId } });
  });
  const { choice, server, adding, setPicked } = usePasswordChoice(reconnect?.id);
  const outcome = connect.outcome;
  const [formAlready, setFormAlready] = useState<string>();
  const already = outcome?.status === "already-connected" ? outcome.accountId : formAlready;
  const existing = list.find((account) => account.id === already);
  const address = existing?.displayName;
  const close = () => {
    if (connect.waiting) connect.cancel();
    onClose();
  };
  const openExisting = (accountId: string) => {
    onClose();
    void navigate({ to: "/overview", search: { account: accountId } });
  };
  return (
    <Dialog open onOpenChange={(open) => (open ? undefined : close())}>
      <DialogContent aria-describedby={undefined}>
        {adding ? (
          <AccountDialogHead
            mark={<ObjectIcon name="mailbox" className="w-14 shrink-0 forced-colors:hidden" />}
            title={t("connect.title")}
          />
        ) : null}
        {choice === undefined ? null : (
          <PasswordSignIn
            choice={choice}
            address={reconnect?.displayName}
            server={server}
            onBack={reconnect === undefined ? () => setPicked(undefined) : onClose}
            onConnected={async ({ outcome }) => {
              // Added again: say so, as for a sign-in in the browser.
              if (reconnect === undefined && outcome.status === "already-connected") {
                setPicked(undefined);
                setFormAlready(outcome.accountId);
                return;
              }
              onClose();
              if (reconnect === undefined)
                await navigate({ to: "/overview", search: { account: outcome.accountId } });
            }}
          />
        )}
        {adding && already !== undefined && (
          <Notice mark={existing && <ProviderIcon provider={existing.provider} />}>
            <span title={address} className="min-w-0 flex-1 break-words">
              {t("connect.already", { address: address ?? "" })}
            </span>
            <Button size="sm" variant="secondary" onClick={() => openExisting(already)}>
              {t("connect.already.open")}
            </Button>
          </Notice>
        )}
        {connect.waiting && (
          <WaitingState
            provider={connect.provider}
            onCancel={connect.cancel}
            disabled={connect.cancelling}
          />
        )}
        {connect.problem !== undefined && (
          <Notice>
            <span className="min-w-0 flex-1">
              {t(problemSays(connect.problem), { vendor: vendorOf(connect.provider) })}
            </span>
          </Notice>
        )}
        {adding && !connect.waiting && (
          <ConnectChoices
            retry={connect.problem === undefined ? undefined : connect.provider}
            onStart={(provider) => {
              setFormAlready(undefined);
              connect.start(provider);
            }}
            onPassword={(choice) => {
              setFormAlready(undefined);
              setPicked(choice);
            }}
          />
        )}
        {adding && <ConnectedList />}
      </DialogContent>
    </Dialog>
  );
}
