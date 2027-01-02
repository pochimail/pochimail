import { registrationOf } from "@pochimail/providers/registry";
import {
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@pochimail/ui/components/dialog";
import { toast } from "@pochimail/ui/components/sonner";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { ConfirmAction, ConfirmCancel, ConfirmDialog } from "#renderer/lib/confirm-dialog.tsx";
import { logFailure } from "#renderer/lib/log-failure.ts";
import { AccountAddress } from "#renderer/lib/provider-icon.tsx";
import { accountsQuery, dropAccountQueries } from "#renderer/lib/query/account-queries.ts";
import { useDeviceLabel } from "#renderer/lib/use-device-label.ts";
import { useWorkerClient } from "#renderer/lib/worker-context.tsx";

export function RemoveAccountDialog({
  account,
  onClose,
}: {
  account: {
    readonly id: string;
    readonly provider: string;
    readonly displayName: string;
  };
  onClose: () => void;
}) {
  const client = useWorkerClient();
  const t = useT();
  const queryClient = useQueryClient();
  const device = useDeviceLabel();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const { name, accountName, vendor = name, oauth } = registrationOf(account.provider);
  // An app password is only ever deleted by hand, in the email account.
  const password = oauth === undefined;
  // Without a revoke address nothing here may promise that access ends.
  const revocable = oauth !== undefined && oauth.revokeUrl !== null;

  const remove = async () => {
    setBusy(true);
    setFailed(false);
    const outcome = await client
      .call("accounts.remove", { accountId: account.id })
      .catch((error: unknown) => {
        logFailure("accounts.remove", error);
        return { status: "failed" } as const;
      });
    setBusy(false);
    if (outcome.status === "failed") {
      setFailed(true);
      return;
    }
    dropAccountQueries(queryClient, account.id);
    const address = account.displayName;
    if (password) toast(t("accounts.removed.appPassword", { address }));
    else
      toast(
        outcome.remoteRevoked && revocable
          ? t("accounts.removed", { address })
          : t("accounts.removed.notRevoked", { address, provider: revocable ? name : vendor }),
      );
    onClose();
    const remaining = await queryClient.fetchQuery({ ...accountsQuery(client), staleTime: 0 });
    if (remaining.length === 0) await navigate({ to: "/connect" });
  };

  const body = () => {
    if (revocable) return t("accounts.remove.body", { device });
    if (!password) return t("accounts.remove.body.byAccount", { device, account: vendor });
    return accountName === undefined
      ? t("accounts.remove.body.appPassword", { device })
      : t("accounts.remove.body.service", { device, service: accountName });
  };
  return (
    <ConfirmDialog onDismiss={() => (busy ? undefined : onClose())}>
      <DialogHeader>
        <DialogTitle>
          <AccountAddress provider={account.provider}>
            {t("accounts.remove.title", { address: account.displayName })}
          </AccountAddress>
        </DialogTitle>
        <DialogDescription>
          {body()}
          <span className="block">{t("action.final")}</span>
        </DialogDescription>
        {failed ? <p role="alert">{t("accounts.remove.failed")}</p> : null}
      </DialogHeader>
      <DialogFooter>
        <ConfirmCancel disabled={busy} onClick={onClose}>
          {t("accounts.remove.cancel")}
        </ConfirmCancel>
        <ConfirmAction disabled={busy} onClick={() => void remove()}>
          {t("accounts.remove.confirm")}
        </ConfirmAction>
      </DialogFooter>
    </ConfirmDialog>
  );
}
