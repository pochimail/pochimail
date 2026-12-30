import { Button } from "@pochimail/ui/components/button";
import {
  Dialog,
  DialogContent,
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
import { logFailure } from "#renderer/lib/log-failure.ts";
import { accountsQuery, dropAccountQueries } from "#renderer/lib/query/account-queries.ts";
import { useDeviceLabel } from "#renderer/lib/use-device-label.ts";
import { useWorkerClient } from "#renderer/lib/worker-context.tsx";

export function RemoveAccountDialog({
  account,
  provider,
  onClose,
}: {
  account: {
    readonly id: string;
    readonly provider: string;
    readonly displayName: string;
    readonly service?: string | undefined;
  };
  provider: string;
  onClose: () => void;
}) {
  const client = useWorkerClient();
  const t = useT();
  const queryClient = useQueryClient();
  const device = useDeviceLabel();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  // Microsoft offers no way to revoke a sign-in, so nothing here may promise it.
  const outlook = account.provider === "microsoft";
  // An app password is only ever deleted by hand, in the email account.
  const imap = account.provider === "imap";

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
    if (imap) toast(t("accounts.removed.imap", { address }));
    else
      toast(
        outcome.remoteRevoked && !outlook
          ? t("accounts.removed", { address })
          : t("accounts.removed.notRevoked", {
              address,
              provider: outlook ? "Microsoft" : provider,
            }),
      );
    onClose();
    const remaining = await queryClient.fetchQuery({ ...accountsQuery(client), staleTime: 0 });
    if (remaining.length === 0) await navigate({ to: "/connect" });
  };

  const body = outlook ? "accounts.remove.body.outlook" : "accounts.remove.body";
  const { service } = account;
  const imapBody = service
    ? t("accounts.remove.body.service", { device, service })
    : t("accounts.remove.body.imap", { device });
  return (
    <Dialog open onOpenChange={(open) => (open || busy ? undefined : onClose())}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("accounts.remove.title", { address: account.displayName })}</DialogTitle>
          <DialogDescription>{imap ? imapBody : t(body, { device })}</DialogDescription>
        </DialogHeader>
        {failed ? <p role="alert">{t("accounts.remove.failed")}</p> : null}
        <DialogFooter>
          <Button variant="secondary" disabled={busy} onClick={onClose}>
            {t("accounts.remove.cancel")}
          </Button>
          <Button variant="destructive" disabled={busy} onClick={() => void remove()}>
            {t("accounts.remove.confirm")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
