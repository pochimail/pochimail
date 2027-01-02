import { REGISTRATIONS, registrationOf } from "@pochimail/providers/registry";
import {
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@pochimail/ui/components/dialog";
import { useLocale, useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useQuery } from "@tanstack/react-query";
import { type ReactNode, useState } from "react";
import { ConfirmAction, ConfirmCancel, ConfirmDialog } from "#renderer/lib/confirm-dialog.tsx";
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

const listed = (locale: string, values: readonly string[]) =>
  new Intl.ListFormat(locale).format([...new Set(values)]);

/** What signing the connected accounts out will and will not end. */
export function SignOutWarning() {
  const client = useWorkerClient();
  const t = useT();
  const device = useDeviceLabel();
  const accounts = useQuery(accountsQuery(client));
  const connected = (accounts.data ?? []).map((account) => registrationOf(account.provider));
  if (connected.some((entry) => entry.oauth === undefined))
    return t("erase.body.appPassword", { device });
  const manual = connected.find((entry) => entry.oauth?.revokeUrl === null);
  if (manual === undefined) return t("erase.body", { device });
  const { name, vendor = name } = manual;
  return t("erase.body.byAccount", { device, provider: name, account: vendor });
}

/** No account can be read, so none can be signed out first. */
export function UnreadableWarning() {
  const t = useT();
  const locale = useLocale();
  const device = useDeviceLabel();
  const pages = REGISTRATIONS.flatMap((entry) => entry.accessPage ?? []);
  return t("erase.unreadable.body", { device, page: listed(locale, pages) });
}

export function EraseDialog({
  onClose,
  children,
}: {
  readonly onClose: () => void;
  /** What erasing leaves behind at the providers. */
  readonly children: ReactNode;
}) {
  const client = useWorkerClient();
  const t = useT();
  const locale = useLocale();
  const device = useDeviceLabel();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [unrevoked, setUnrevoked] = useState<readonly Unrevoked[]>([]);
  const byHand = unrevoked.length > 0;
  // Once accounts are removed, only finishing is left, unless finishing failed.
  const mustFinish = byHand && !failed;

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
    <ConfirmDialog onDismiss={() => (busy || mustFinish ? undefined : onClose())}>
      <DialogHeader>
        <DialogTitle>{t("erase.title", { device })}</DialogTitle>
        <DialogDescription className="break-words">
          {byHand
            ? t("erase.unrevoked", {
                addresses: listed(
                  locale,
                  unrevoked.map((entry) => entry.address),
                ),
                vendor: listed(
                  locale,
                  unrevoked.map((entry) => entry.vendor),
                ),
                page: listed(
                  locale,
                  unrevoked.map((entry) => entry.page),
                ),
              })
            : children}
          <span className="block">{t("action.final")}</span>
        </DialogDescription>
        {failed ? <p role="alert">{t("erase.failed")}</p> : null}
      </DialogHeader>
      <DialogFooter>
        {!mustFinish && (
          <ConfirmCancel disabled={busy} onClick={onClose}>
            {t("erase.cancel")}
          </ConfirmCancel>
        )}
        <ConfirmAction disabled={busy} onClick={() => void erase()}>
          {t(byHand ? "erase.finish" : "erase.confirm")}
        </ConfirmAction>
      </DialogFooter>
    </ConfirmDialog>
  );
}
