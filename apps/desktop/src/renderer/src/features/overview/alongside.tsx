import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { cn } from "@pochimail/ui/lib/utils";
import { AccountGlyph, AccountRow, AccountText } from "#renderer/lib/account-row.tsx";
import { accountStateWords, useAccountStates } from "#renderer/lib/account-states.ts";
import { SECTION_TITLE_CLASS } from "#renderer/lib/screen-heading.tsx";
import { useSelectedAccounts } from "#renderer/lib/use-selected-accounts.ts";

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
