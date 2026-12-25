import { Icon } from "@pochimail/ui/components/icon";
import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useReconnect, useSignedOut } from "#renderer/lib/needs-reauth.tsx";
import { useSelectedAccounts } from "#renderer/lib/use-selected-accounts.ts";
import { MoveDetail, MoveRow, MoveTitle, moveActionClass, waitingMoveClass } from "./move-row.tsx";

export function SignedOutMoves({ t }: { readonly t: T }) {
  const { list, accountIds } = useSelectedAccounts();
  const signedOut = useSignedOut(accountIds);
  const reconnect = useReconnect();
  const lost = list.filter((account) => signedOut.includes(account.id));
  return lost.map((account) => (
    <MoveRow key={account.id} edge="kept" icon="warn" className={waitingMoveClass}>
      <MoveTitle>{t("cleanup.signedOut.title", { account: account.displayName })}</MoveTitle>
      <MoveDetail>{t("cleanup.signedOut.detail")}</MoveDetail>
      <button
        type="button"
        onClick={() => void reconnect(account.id)}
        className={moveActionClass(false)}
      >
        {t("cleanup.signedOut.action")}
        <Icon name="chev" className="size-4" />
      </button>
    </MoveRow>
  ));
}
