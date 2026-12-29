import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { AccountGlyph, AccountRow, AccountText } from "#renderer/lib/account-row.tsx";
import { accountStateWords, useAccountStates } from "#renderer/lib/account-states.ts";
import { SectionTitle } from "#renderer/lib/screen-heading.tsx";
import { useSelectedAccounts } from "#renderer/lib/use-selected-accounts.ts";

export function AlongsideAccounts({ t }: { readonly t: T }) {
  const { list } = useSelectedAccounts();
  const stateOf = useAccountStates();
  return (
    <section aria-labelledby="overview-accounts" className="min-w-0">
      <SectionTitle id="overview-accounts" className="m-0">
        {t("overview.alongside.accounts")}
      </SectionTitle>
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
