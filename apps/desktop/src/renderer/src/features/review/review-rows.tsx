import { CheckboxCard } from "@pochimail/ui/components/checkbox-card";
import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { sizeLabel } from "../../lib/size-label.ts";
import { type ReviewItem, rowKey } from "./use-review-list.ts";

const FLAG = "font-semibold text-foreground";

/** Why it is filed here, in words: only when the reason is a known code, so an older decision says nothing. */
const explanationParts = (item: ReviewItem, t: T): string[] =>
  item.explanation.reason === null ? [] : [t(`explain.reason.${item.explanation.reason}`)];

/** Size and the flags that matter, in words: Suspicious, Protected, Archived. */
function Details({ item, t }: { readonly item: ReviewItem; readonly t: T }) {
  const parts = [
    item.snippet,
    item.sizeBytes === null ? "" : sizeLabel(item.sizeBytes, t),
    item.archived ? t("review.row.archived") : "",
    ...explanationParts(item, t),
  ].filter((part) => part !== "");
  return (
    <>
      {item.suspicious && (
        <span className={`${FLAG} text-destructive`}>{t("review.row.suspicious")} · </span>
      )}
      {item.kept && <span className={FLAG}>{t("review.row.kept")} · </span>}
      {item.protectedMail && <span className={FLAG}>{t("review.row.protected")} · </span>}
      {parts.join(" · ")}
    </>
  );
}

/** The emails of one type, one pickable row each. A protected email is shown, never pickable (ADR 0012). */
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
  return (
    <ul className="m-0 flex list-none flex-col border-t p-0">
      {items.map((item) => (
        <li key={rowKey(item)} className="border-b">
          <CheckboxCard
            className="rounded-none bg-transparent shadow-none"
            title={item.subject === "" ? t("review.list.noSubject") : item.subject}
            description={<Details item={item} t={t} />}
            checked={!item.protectedMail && picked.has(rowKey(item))}
            disabled={item.protectedMail}
            onCheckedChange={(checked) => onToggle(item, checked === true)}
          />
        </li>
      ))}
    </ul>
  );
}
