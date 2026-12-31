import type { ConnectionKind } from "@pochimail/mailbox/policies/connections";
import { Button } from "@pochimail/ui/components/button";
import { useLocale, useT } from "@pochimail/ui/i18n/i18n-provider.tsx";

export const MARK_FILTERS = ["close", "change"] as const;
export type MarkFilter = (typeof MARK_FILTERS)[number];

export interface ConnectionsSearch {
  readonly tab?: ConnectionKind | undefined;
  readonly closed?: true | undefined;
  readonly mark?: MarkFilter | undefined;
  readonly find?: string | undefined;
}

export function ListFilters({
  marked,
  mark,
  search,
  onMark,
  onSearch,
}: {
  readonly marked: Readonly<Record<MarkFilter, number>> | undefined;
  readonly mark: MarkFilter | undefined;
  readonly search: string;
  readonly onMark: (mark: MarkFilter | undefined) => void;
  readonly onSearch: (search: string) => void;
}) {
  const t = useT();
  const locale = useLocale();
  const any = marked !== undefined && marked.change + marked.close > 0;
  const pressed = mark !== undefined && marked !== undefined && marked[mark] > 0 ? mark : undefined;
  const filter = (value: MarkFilter | undefined, label: string) => (
    <Button
      key={value ?? "all"}
      size="sm"
      variant="ghost"
      aria-pressed={pressed === value}
      className="aria-pressed:bg-card aria-pressed:font-semibold aria-pressed:shadow-(--lift)"
      onClick={() => onMark(value)}
    >
      {label}
    </Button>
  );
  return (
    <div className="flex flex-wrap items-center gap-3">
      {any && (
        <fieldset className="m-0 flex flex-wrap gap-0.5 rounded-xl border-0 bg-muted p-0.5">
          <legend className="sr-only">{t("connections.filter.label")}</legend>
          {filter(undefined, t("connections.filter.all"))}
          {MARK_FILTERS.filter((each) => marked[each] > 0).map((each) =>
            filter(
              each,
              `${t(`connections.filter.${each}`)} ${marked[each].toLocaleString(locale)}`,
            ),
          )}
        </fieldset>
      )}
      <input
        type="search"
        maxLength={100}
        aria-label={t("connections.find")}
        placeholder={t("connections.find")}
        defaultValue={search}
        onChange={(event) => onSearch(event.target.value)}
        className="ml-auto h-9 max-w-60 min-w-0 flex-[1_1_12rem] rounded-lg border border-input bg-card px-3 text-ui text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
      />
    </div>
  );
}
