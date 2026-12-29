import { Button } from "@pochimail/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@pochimail/ui/components/dialog";
import { useLocale, useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { logFailure } from "#renderer/lib/log-failure.ts";
import { accountsQuery } from "#renderer/lib/query/account-queries.ts";
import { useDeviceLabel } from "#renderer/lib/use-device-label.ts";
import { useWorkerClient } from "#renderer/lib/worker-context.tsx";
import type { RpcClient } from "#shared/ipc/client.ts";

async function removeAccounts(client: RpcClient): Promise<string[]> {
  const unrevoked: string[] = [];
  for (const account of await client.call("accounts.list")) {
    const outcome = await client
      .call("accounts.remove", { accountId: account.id })
      .catch((error: unknown) => {
        logFailure("accounts.remove", error);
        return { status: "failed" } as const;
      });
    // The list names Google's page; Outlook access is covered by the first message.
    const left = outcome.status === "failed" || !outcome.remoteRevoked;
    if (left && account.provider === "google") unrevoked.push(account.displayName);
  }
  return unrevoked;
}

export function EraseDialog({
  onClose,
  unreadable = false,
}: {
  onClose: () => void;
  /** No account can be read, so none can be signed out first. */
  unreadable?: boolean;
}) {
  const client = useWorkerClient();
  const t = useT();
  const locale = useLocale();
  const device = useDeviceLabel();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [unrevoked, setUnrevoked] = useState<readonly string[]>([]);
  const byHand = unrevoked.length > 0;
  const accounts = useQuery(accountsQuery(client));
  const outlook = accounts.data?.some((account) => account.provider === "microsoft") === true;
  const imap = accounts.data?.some((account) => account.provider === "imap") === true;
  const oauthBody = outlook ? "erase.body.outlook" : "erase.body";
  const body = imap ? "erase.body.imap" : oauthBody;

  const erase = async () => {
    setBusy(true);
    setFailed(false);
    try {
      const left = byHand ? [] : await removeAccounts(client);
      if (left.length > 0) {
        setUnrevoked(left);
        setBusy(false);
        return;
      }
      await window.pochimail.eraseEverything();
    } catch (error) {
      logFailure("erase", error);
      setFailed(true);
      setBusy(false);
    }
  };

  const closable = !busy && (!byHand || failed);
  return (
    <Dialog open onOpenChange={(open) => (open || !closable ? undefined : onClose())}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("erase.title", { device })}</DialogTitle>
          <DialogDescription className="break-words">
            {byHand
              ? t("erase.unrevoked", {
                  addresses: new Intl.ListFormat(locale).format(unrevoked),
                })
              : t(unreadable ? "erase.unreadable.body" : body, { device })}
          </DialogDescription>
        </DialogHeader>
        {failed ? <p role="alert">{t("erase.failed")}</p> : null}
        <DialogFooter>
          {byHand && !failed ? null : (
            <Button variant="secondary" disabled={busy} onClick={onClose}>
              {t("erase.cancel")}
            </Button>
          )}
          <Button variant="destructive" disabled={busy} onClick={() => void erase()}>
            {t(byHand ? "erase.finish" : "erase.confirm")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
