import { REGISTRATIONS, registrationOf } from "@pochimail/providers/registry";
import { DialogDescription } from "@pochimail/ui/components/dialog";
import { useLocale, useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { ConfirmDialog } from "#renderer/lib/confirm-dialog.tsx";
import { logFailure } from "#renderer/lib/log-failure.ts";
import { accountsQuery } from "#renderer/lib/query/account-queries.ts";
import { useDeviceLabel } from "#renderer/lib/use-device-label.ts";
import { useWorkerClient } from "#renderer/lib/worker-context.tsx";
import type { RpcClient } from "#shared/ipc/client.ts";

interface Unrevoked {
  readonly address: string;
  readonly vendor: string;
  readonly page: string;
}

async function removeAccounts(client: RpcClient): Promise<Unrevoked[]> {
  const unrevoked: Unrevoked[] = [];
  for (const account of await client.call("accounts.list")) {
    const outcome = await client
      .call("accounts.remove", { accountId: account.id })
      .catch((error: unknown) => {
        logFailure("accounts.remove", error);
        return { status: "failed" } as const;
      });
    // Only a provider with a page to open is listed; the others are covered by the first message.
    const left = outcome.status === "failed" || !outcome.remoteRevoked;
    const { vendor, name, accessPage } = registrationOf(account.provider);
    if (left && accessPage !== undefined)
      unrevoked.push({ address: account.displayName, vendor: vendor ?? name, page: accessPage });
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
  const [unrevoked, setUnrevoked] = useState<readonly Unrevoked[]>([]);
  const byHand = unrevoked.length > 0;
  const accounts = useQuery(accountsQuery(client));
  const connected = (accounts.data ?? []).map((account) => registrationOf(account.provider));
  const list = new Intl.ListFormat(locale);
  const listed = (values: readonly string[]) => list.format([...new Set(values)]);
  const warning = () => {
    if (unreadable) {
      const pages = REGISTRATIONS.flatMap((entry) => entry.accessPage ?? []);
      return t("erase.unreadable.body", { device, page: listed(pages) });
    }
    if (connected.some((entry) => entry.oauth === undefined))
      return t("erase.body.appPassword", { device });
    const manual = connected.find((entry) => entry.oauth?.revokeUrl === null);
    if (manual === undefined) return t("erase.body", { device });
    const { name, vendor = name } = manual;
    return t("erase.body.byAccount", { device, provider: name, account: vendor });
  };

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

  return (
    <ConfirmDialog
      title={t("erase.title", { device })}
      cancel={t("erase.cancel")}
      confirm={t(byHand ? "erase.finish" : "erase.confirm")}
      busy={busy}
      onCancel={byHand && !failed ? undefined : onClose}
      onConfirm={() => void erase()}
    >
      <DialogDescription className="break-words">
        {byHand
          ? t("erase.unrevoked", {
              addresses: listed(unrevoked.map((entry) => entry.address)),
              vendor: listed(unrevoked.map((entry) => entry.vendor)),
              page: listed(unrevoked.map((entry) => entry.page)),
            })
          : warning()}
        <span className="block">{t("action.final")}</span>
      </DialogDescription>
      {failed ? <p role="alert">{t("erase.failed")}</p> : null}
    </ConfirmDialog>
  );
}
