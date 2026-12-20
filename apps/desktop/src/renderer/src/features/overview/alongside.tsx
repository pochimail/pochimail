import { NextUp, NextUpNow, NextUpStep } from "@pochimail/ui/components/next-up";
import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { cn } from "@pochimail/ui/lib/utils";
import { AccountGlyph, AccountRow, AccountText } from "#renderer/lib/account-row.tsx";
import { accountStateWords, useAccountStates } from "#renderer/lib/account-states.ts";
import { SECTION_TITLE_CLASS } from "#renderer/lib/screen-heading.tsx";
import { useSelectedAccounts } from "#renderer/lib/use-selected-accounts.ts";
import type { Alongside } from "./masthead-view.ts";

export function AlongsideNext({ alongside, t }: { readonly alongside: Alongside; readonly t: T }) {
  return (
    <NextUp title={t("overview.alongside.next.title", { address: alongside.address })}>
      <NextUpStep
        object="pigeonholes"
        state="now"
        title={
          <>
            {t("overview.alongside.next.moves")}
            <NextUpNow>{t("overview.next.now")}</NextUpNow>
          </>
        }
        description={t("overview.alongside.next.moves.detail")}
      />
      <NextUpStep
        object="tray"
        title={t("overview.alongside.next.waiting")}
        description={t("overview.alongside.next.waiting.detail")}
      />
      <NextUpStep
        object="folder"
        title={t("overview.alongside.next.documents")}
        description={t("overview.alongside.next.documents.detail")}
      />
    </NextUp>
  );
}

export function AlongsideAccounts({ t }: { readonly t: T }) {
  const { list } = useSelectedAccounts();
  const stateOf = useAccountStates();
  return (
    <section aria-labelledby="overview-accounts" className="min-w-0">
      <h2 id="overview-accounts" className={cn("m-0", SECTION_TITLE_CLASS)}>
        {t("overview.alongside.accounts")}
      </h2>
      <ul className="m-0 mt-2 list-none p-0">
        {list.map((account) => (
          <AccountRow key={account.id}>
            <AccountGlyph provider={account.provider} />
            <AccountText address={account.displayName}>
              {accountStateWords(stateOf(account.id), t)}
            </AccountText>
          </AccountRow>
        ))}
      </ul>
    </section>
  );
}
