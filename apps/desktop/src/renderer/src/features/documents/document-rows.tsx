import { CheckboxCard } from "@pochimail/ui/components/checkbox-card";
import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";
import type { OutputOf } from "#shared/ipc/contract.ts";
import { useAppLocale } from "../../lib/locale.ts";
import { useSenderNames } from "../../lib/use-sender-names.ts";

type Page = Extract<OutputOf<"documents.list">, { status: "ok" }>;
export type DocumentItem = Page["items"][number];

/** One key per sender across accounts: a sender key is only unique inside an account. */
export const itemKey = (item: Pick<DocumentItem, "accountId" | "senderKey">): string =>
  `${item.accountId}|${item.senderKey}`;

/**
 * The senders whose mail carries documents, one selectable row each: how many emails and the newest date, never a
 * file name. A sender whose documents are all saved is shown as saved and cannot be picked again.
 */
export function DocumentRows({
  items,
  selected,
  onToggle,
  t,
}: {
  readonly items: readonly DocumentItem[];
  readonly selected: ReadonlySet<string>;
  readonly onToggle: (item: DocumentItem, checked: boolean) => void;
  readonly t: T;
}) {
  const locale = useAppLocale();
  const { nameOf, settled } = useSenderNames(items);
  return (
    <ul className="m-0 flex list-none flex-col gap-3 p-0">
      {items.map((item) => (
        <li key={itemKey(item)}>
          <CheckboxCard
            title={
              nameOf(item.accountId, item.messageId) ??
              item.domain ??
              (settled ? t("review.row.unknownSender") : "\u00a0")
            }
            description={[
              t("review.row.emails", { count: item.emails }),
              new Date(item.lastAt).toLocaleDateString(locale, { dateStyle: "medium" }),
              ...(item.saved ? [t("documents.saved")] : []),
            ].join(" · ")}
            checked={item.saved || selected.has(itemKey(item))}
            disabled={item.saved}
            onCheckedChange={(checked) => onToggle(item, checked === true)}
          />
        </li>
      ))}
    </ul>
  );
}
