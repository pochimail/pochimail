import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { TriangleAlertIcon } from "lucide-react";
import { useNeedsReauth, useReconnect } from "#renderer/lib/needs-reauth.tsx";
import { useSelectedAccounts } from "#renderer/lib/use-selected-accounts.ts";
import { MoveDetail, MoveRow, MoveTitle, moveActionClass } from "./move-row.tsx";

export function SignedOutMoves({ t }: { readonly t: T }) {
  const { list, accountIds } = useSelectedAccounts();
  const needsReauth = useNeedsReauth();
  const reconnect = useReconnect();
  const lost = list.filter(
    (account) =>
      accountIds.includes(account.id) &&
      needsReauth.some((entry) => entry.accountId === account.id),
  );
  return lost.map((account) => (
    <MoveRow
      key={account.id}
      edge="kept"
      icon={TriangleAlertIcon}
      className="border-dashed border-ink-3"
    >
      <MoveTitle>{t("cleanup.signedOut.title", { account: account.displayName })}</MoveTitle>
      <MoveDetail>{t("cleanup.signedOut.detail")}</MoveDetail>
      <button
        type="button"
        onClick={() => void reconnect(account.id)}
        className={moveActionClass(false)}
      >
        {t("cleanup.signedOut.action")}
      </button>
    </MoveRow>
  ));
}
