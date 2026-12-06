import type { DocumentKind } from "@pochimail/documents/model/document-kind";
import { Button } from "@pochimail/ui/components/button";
import { DocPreviewStack } from "@pochimail/ui/components/doc-preview";
import { MonthStrip, MonthStripMark } from "@pochimail/ui/components/month-strip";
import { type T, useLocale } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { ChevronRightIcon } from "lucide-react";
import { Fragment } from "react";
import { DocumentSheet } from "./document-sheet.tsx";
import { markText } from "./documents-copy.ts";
import { type IssuerRow as Issuer, monthsOf } from "./documents-view.ts";

/** Pixels the first page is drawn at in a row: twice the 56 it is shown at, for sharp screens. */
const ROW_PAGE_WIDTH = 112;

/** Columns of the list and of its month header, so the strips line up. */
export const ISSUER_COLUMNS =
  "grid-cols-[3.5rem_minmax(0,1fr)_14rem_6rem] @max-desktop:grid-cols-[3.5rem_minmax(0,1fr)_11rem_6rem] @max-compact:grid-cols-[3.5rem_minmax(0,1fr)_auto]";

/** One issuer's stack for the shown kind and year: its page, its name and how many with a chevron that opens it, twelve months, and what is left to save. */
export function IssuerRow({
  issuer,
  name,
  kind,
  year,
  selected,
  onSelect,
  onSave,
  saving,
  t,
}: {
  readonly issuer: Issuer;
  readonly name: string;
  readonly kind: DocumentKind;
  readonly year: string;
  readonly selected: boolean;
  readonly onSelect: () => void;
  readonly onSave: () => void;
  readonly saving: boolean;
  readonly t: T;
}) {
  const locale = useLocale();
  const months = monthsOf(issuer.months);
  const missing = issuer.count - issuer.saved;
  // An issuer with more than one document shows its page on a pile of them.
  const Pile = issuer.count > 1 ? DocPreviewStack : Fragment;
  return (
    <li
      className={`grid items-center gap-x-4 gap-y-1 border-b border-border py-4 ${ISSUER_COLUMNS}`}
    >
      <button
        type="button"
        aria-pressed={selected}
        aria-label={t("documents.issuer.pick", { issuer: name })}
        onClick={onSelect}
        className="col-span-2 -mx-2 -my-1 flex min-w-0 items-center gap-4 rounded-lg px-2 py-1 text-left outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none aria-pressed:bg-accent"
      >
        <Pile>
          <DocumentSheet
            preview={issuer.preview}
            kind={kind}
            issuer={name}
            width={ROW_PAGE_WIDTH}
            className="w-14"
          />
        </Pile>
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="truncate text-body font-medium">{name}</span>
          <span className="text-ui text-muted-foreground">
            {t("documents.issuer.meta", { count: issuer.count })}
            {missing > 0 && ` · ${t("documents.issuer.onlyInGmail", { count: missing })}`}
          </span>
        </span>
        <ChevronRightIcon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
      </button>
      <MonthStrip
        role="group"
        className="@max-compact:hidden"
        aria-label={t("documents.months.header", { year })}
      >
        {months.map((month) => {
          const text = markText(t, locale, year, month);
          return (
            <MonthStripMark key={month.month} state={month.state} aria-label={text} title={text} />
          );
        })}
      </MonthStrip>
      {missing > 0 ? (
        <Button
          variant="secondary"
          size="sm"
          className="justify-self-end"
          disabled={saving}
          aria-label={t("documents.issuer.save.for", { count: missing, issuer: name })}
          onClick={onSave}
        >
          {t("documents.issuer.save", { count: missing })}
        </Button>
      ) : (
        <span className="justify-self-end text-ui text-muted-foreground">
          {t("documents.issuer.allSaved")}
        </span>
      )}
    </li>
  );
}
