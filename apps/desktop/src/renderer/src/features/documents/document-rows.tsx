import { CheckboxCard } from "@pochimail/ui/components/checkbox-card";
import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";
import type { OutputOf } from "#shared/ipc/contract.ts";

type Page = Extract<OutputOf<"documents.list">, { status: "ok" }>;
export type DocumentItem = Page["items"][number];

/** One key per document across accounts: ids are only unique inside an account. */
export const itemKey = (item: Pick<DocumentItem, "accountId" | "id">): string =>
  `${item.accountId}|${item.id}`;

const BYTES_PER_MB = 1_000_000;

/** KB below a megabyte, MB above: the units the Overview already uses. */
function sizeLabel(t: T, bytes: number): string {
  if (bytes < BYTES_PER_MB)
    return t("documents.size.kb", { size: Math.max(1, Math.round(bytes / 1000)) });
  return t("overview.size.mb", { size: Math.round(bytes / (BYTES_PER_MB / 10)) / 10 });
}

/**
 * The documents found in mail, one selectable row each. A saved document is shown as saved and cannot be picked
 * again. Names live in memory here only (ADR 0014).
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
  return (
    <ul className="m-0 flex list-none flex-col gap-3 p-0">
      {items.map((item) => (
        <li key={itemKey(item)}>
          <CheckboxCard
            title={item.name}
            description={
              item.saved
                ? `${sizeLabel(t, item.sizeBytes)} · ${t("documents.saved")}`
                : sizeLabel(t, item.sizeBytes)
            }
            checked={item.saved || selected.has(itemKey(item))}
            disabled={item.saved}
            onCheckedChange={(checked) => onToggle(item, checked === true)}
          />
        </li>
      ))}
    </ul>
  );
}
