import {
  AccountSwitcher,
  AccountSwitcherContent,
  AccountSwitcherGroup,
  AccountSwitcherItem,
  AccountSwitcherLabel,
  AccountSwitcherTrigger,
  ALL_ACCOUNTS,
} from "@pochimail/ui/components/account-switcher";
import { DropdownMenuItem, DropdownMenuSeparator } from "@pochimail/ui/components/dropdown-menu";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { cn } from "@pochimail/ui/lib/utils";
import { useNavigate } from "@tanstack/react-router";
import {
  ChevronDownIcon,
  PlusIcon,
  RotateCwIcon,
  SettingsIcon,
  TriangleAlertIcon,
  UsersIcon,
} from "lucide-react";
import { useId, useState } from "react";
import { accountStateWords, useAccountStates } from "#renderer/lib/account-states.ts";
import { AddAccountDialog } from "#renderer/lib/add-account-dialog.tsx";
import { ProviderIcon } from "#renderer/lib/provider-icon.tsx";
import { useSelectedAccounts } from "#renderer/lib/use-selected-accounts.ts";

const DOT = "size-2 shrink-0 rounded-full";
const PROVIDER_DOT = {
  google: "bg-(--provider-google-blue)",
  microsoft: "bg-(--provider-microsoft-blue)",
} as const;
const MENU_ITEM = "cursor-pointer gap-2.5 rounded-md px-2.5 py-2";

export function AccountMenu() {
  const t = useT();
  const navigate = useNavigate();
  const { accounts, list, selected } = useSelectedAccounts();
  const stateOf = useAccountStates();
  const [adding, setAdding] = useState(false);
  const stateId = useId();
  const current = list.find((a) => a.id === selected);
  const allLabel =
    list.length === 0 ? t("switcher.all") : t("switcher.allCount", { count: list.length });
  const currentLabel = current?.displayName ?? allLabel;
  const selectAccount = (next: string) =>
    void navigate({
      to: ".",
      search: (prev) => {
        const { account: _previous, ...rest } = prev;
        return next === ALL_ACCOUNTS ? rest : { ...rest, account: next };
      },
    });
  return (
    <>
      <AccountSwitcher>
        <AccountSwitcherTrigger
          aria-label={`${t("switcher.menu")}: ${currentLabel}`}
          title={currentLabel}
        >
          <span aria-hidden="true" className="flex @min-desktop:hidden">
            {current ? <ProviderIcon provider={current.provider} /> : <UsersIcon />}
          </span>
          <AccountSwitcherLabel>{currentLabel}</AccountSwitcherLabel>
          <ChevronDownIcon aria-hidden="true" className="@min-phone:@max-desktop:hidden" />
        </AccountSwitcherTrigger>
        <AccountSwitcherContent className="w-80 max-w-[calc(100vw-24px)]">
          <AccountSwitcherGroup value={selected ?? ALL_ACCOUNTS} onValueChange={selectAccount}>
            <AccountSwitcherItem value={ALL_ACCOUNTS}>
              <span aria-hidden="true" className={cn(DOT, "bg-foreground")} />
              <span className="min-w-0 flex-1 font-semibold">{t("switcher.all")}</span>
            </AccountSwitcherItem>
            {list.map((account) => (
              <AccountSwitcherItem
                key={account.id}
                value={account.id}
                title={account.displayName}
                aria-label={account.displayName}
                aria-describedby={`${stateId}-${account.id}`}
              >
                {stateOf(account.id).kind === "signedOut" ? (
                  <TriangleAlertIcon aria-hidden="true" className="size-4 text-muted-foreground" />
                ) : (
                  <span
                    aria-hidden="true"
                    data-provider={account.provider}
                    className={cn(DOT, PROVIDER_DOT[account.provider])}
                  />
                )}
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate">{account.displayName}</span>
                  <span
                    id={`${stateId}-${account.id}`}
                    className="text-caption text-muted-foreground"
                  >
                    {accountStateWords(stateOf(account.id), t)}
                  </span>
                </span>
              </AccountSwitcherItem>
            ))}
          </AccountSwitcherGroup>
          {accounts.isError && (
            <DropdownMenuItem
              role="alert"
              className={MENU_ITEM}
              onSelect={(event) => {
                event.preventDefault();
                void accounts.refetch();
              }}
            >
              <RotateCwIcon aria-hidden="true" />
              <span className="min-w-0 flex-1">{t("shell.error.title")}</span>
              <span className="font-medium">{t("error.tryAgain")}</span>
            </DropdownMenuItem>
          )}
          <DropdownMenuSeparator />
          <DropdownMenuItem className={MENU_ITEM} onSelect={() => setAdding(true)}>
            <PlusIcon aria-hidden="true" />
            {t("switcher.add")}
          </DropdownMenuItem>
          <DropdownMenuItem
            className={MENU_ITEM}
            onSelect={() => void navigate({ to: "/settings" })}
          >
            <SettingsIcon aria-hidden="true" />
            {t("switcher.manage")}
          </DropdownMenuItem>
        </AccountSwitcherContent>
      </AccountSwitcher>
      {adding && <AddAccountDialog onClose={() => setAdding(false)} />}
    </>
  );
}
