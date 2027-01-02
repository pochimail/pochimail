import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { AccountStateRow } from "#renderer/lib/account-row.tsx";
import { SectionTitle } from "#renderer/lib/screen-heading.tsx";
import { useSelectedAccounts } from "#renderer/lib/use-selected-accounts.ts";

export function AlongsideAccounts() {
  const t = useT();
  const { list } = useSelectedAccounts();
  return (
    <section aria-labelledby="overview-accounts" className="min-w-0">
      <SectionTitle id="overview-accounts" className="m-0">
        {t("overview.alongside.accounts")}
      </SectionTitle>
      <ul className="m-0 mt-2 list-none p-0">
        {list.map((account) => (
          <AccountStateRow key={account.id} account={account} />
        ))}
      </ul>
    </section>
  );
}
