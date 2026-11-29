import { CheckboxCard } from "@pochimail/ui/components/checkbox-card";
import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useAppLocale } from "../../lib/locale.ts";
import { sizeLabel } from "../../lib/size-label.ts";
import { useSenderNames } from "../../lib/use-sender-names.ts";
import { type ReviewItem, rowKey } from "./use-review-list.ts";

/** A name still on its way and no domain to show: the line keeps its height, so nothing moves when the name arrives. */
const TitleSkeleton = () => (
  <span
    aria-hidden="true"
    className="inline-block h-4 w-32 animate-pulse rounded bg-muted align-middle"
  />
);

const FLAG = "font-semibold text-foreground";

/** The flags that matter, then how many emails, their size and the newest date: never a subject or a snippet. */
function Details({
  item,
  locale,
  t,
}: {
  readonly item: ReviewItem;
  readonly locale: string;
  readonly t: T;
}) {
  const parts = [
    ...(item.senders > 1 ? [t("review.row.addresses", { count: item.senders })] : []),
    t("review.row.emails", { count: item.emails }),
    item.sizeBytes === null ? "" : sizeLabel(item.sizeBytes, t),
    new Date(item.lastAt).toLocaleDateString(locale, { dateStyle: "medium" }),
  ].filter((part) => part !== "");
  return (
    <>
      {item.suspicious && (
        <span className={`${FLAG} text-destructive`}>{t("review.row.suspicious")} · </span>
      )}
      {item.kept && <span className={FLAG}>{t("review.row.kept")} · </span>}
      {(item.protectedMail || item.hasProtected) && (
        <span className={FLAG}>{t("review.row.protected")} · </span>
      )}
      {parts.join(" · ")}
    </>
  );
}

/** The senders of one type, one pickable row each. A protected sender is shown, never pickable (ADR 0012). */
export function ReviewRows({
  items,
  picked,
  onToggle,
  t,
}: {
  readonly items: readonly ReviewItem[];
  readonly picked: ReadonlySet<string>;
  readonly onToggle: (item: ReviewItem, checked: boolean) => void;
  readonly t: T;
}) {
  const locale = useAppLocale();
  const { nameOf, settled } = useSenderNames(items);
  return (
    <ul className="m-0 flex list-none flex-col border-t p-0">
      {items.map((item) => (
        <li key={rowKey(item)} className="border-b">
          <CheckboxCard
            className="rounded-none bg-transparent shadow-none"
            title={
              nameOf(item.accountId, item.messageId) ??
              item.domain ??
              (settled ? t("review.row.unknownSender") : <TitleSkeleton />)
            }
            description={<Details item={item} locale={locale} t={t} />}
            checked={!item.protectedMail && picked.has(rowKey(item))}
            disabled={item.protectedMail}
            onCheckedChange={(checked) => onToggle(item, checked === true)}
          />
        </li>
      ))}
    </ul>
  );
}
