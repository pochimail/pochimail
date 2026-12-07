import type { DocumentKind } from "@pochimail/documents/model/document-kind";
import { Button } from "@pochimail/ui/components/button";
import { type T, useLocale } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { SECTION_TITLE_CLASS } from "#renderer/lib/screen-heading.tsx";
import { sizeLabel } from "#renderer/lib/size-label.ts";
import { DocumentSheet } from "./document-sheet.tsx";
import { destinationText, monthOfYear } from "./documents-copy.ts";
import type { IssuerRow, KindRow } from "./documents-view.ts";

/** Pixels a saved picture is drawn at in the pane: twice the 176 it is shown at. */
const PANE_PAGE_WIDTH = 352;

/** What is known about the shown issuer's documents, from what is stored: kind, newest month, size, saved, folder; a saved picture when there is one. */
export function DetailsPane({
  issuer,
  name,
  kind,
  year,
  destination,
  saving,
  onSave,
  t,
}: {
  readonly issuer: IssuerRow | undefined;
  readonly name: string;
  readonly kind: DocumentKind;
  readonly year: string;
  readonly destination: KindRow["destination"];
  readonly saving: boolean;
  readonly onSave: () => void;
  readonly t: T;
}) {
  const locale = useLocale();
  if (issuer === undefined)
    return (
      <aside aria-labelledby="details-title" className="flex min-w-0 flex-col gap-4">
        <h2 id="details-title" className={SECTION_TITLE_CLASS}>
          {t("documents.pane.title")}
        </h2>
        <p className="m-0 text-ui text-muted-foreground">{t("documents.pane.pick")}</p>
      </aside>
    );
  const missing = issuer.count - issuer.saved;
  const newest = issuer.months.findLastIndex((month) => month.count > 0) + 1;
  const facts = [
    ["documents.details.kind", t(`documents.kind.${kind}`)],
    ["documents.details.newest", newest === 0 ? "" : monthOfYear(locale, year, newest)],
    ["documents.details.size", sizeLabel(issuer.bytes, t)],
    [
      "documents.details.saved",
      missing === 0
        ? t("documents.issuer.allSaved")
        : `${t("documents.progress", { saved: issuer.saved, count: issuer.count })} · ${t("documents.issuer.onlyInGmail", { count: missing })}`,
    ],
  ] as const;
  const folder = destinationText(t, destination);
  return (
    <aside
      aria-labelledby="details-title"
      className="flex min-w-0 flex-col gap-4 @min-desktop:sticky @min-desktop:top-8 @min-desktop:self-start"
    >
      <h2 id="details-title" className={SECTION_TITLE_CLASS}>
        {t("documents.pane.title")}
      </h2>
      {issuer.preview !== null && (
        <DocumentSheet
          preview={issuer.preview}
          kind={kind}
          issuer={name}
          width={PANE_PAGE_WIDTH}
          className="w-44"
        />
      )}
      <div className="flex min-w-0 flex-col gap-3">
        <p className="m-0 truncate text-body font-medium">{name}</p>
        <dl className="m-0 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1.5 text-ui">
          {facts.map(([label, value]) => (
            <div key={label} className="contents">
              <dt className="text-muted-foreground">{t(label)}</dt>
              <dd className="m-0 break-words">{value}</dd>
            </div>
          ))}
          <dt className="text-muted-foreground">{t("documents.details.folder")}</dt>
          <dd className="m-0 truncate" title={folder}>
            {folder}
          </dd>
        </dl>
        {missing > 0 && (
          <Button
            variant="secondary"
            size="sm"
            className="self-start"
            disabled={saving}
            onClick={onSave}
          >
            {t("documents.issuer.save", { count: missing })}
          </Button>
        )}
      </div>
    </aside>
  );
}
