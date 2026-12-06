import type { DocumentKind } from "@pochimail/documents/model/document-kind";
import { Button } from "@pochimail/ui/components/button";
import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { SECTION_TITLE_CLASS } from "#renderer/lib/screen-heading.tsx";
import { DocumentSheet } from "./document-sheet.tsx";
import type { IssuerRow, KindRow } from "./documents-view.ts";

/** Pixels the first page is drawn at in the pane: twice the 176 it is shown at. */
const PANE_PAGE_WIDTH = 352;

/** The shown issuer's latest saved page, large, with where its documents go and the one save for it; or what to do to get one. */
export function PreviewPane({
  issuer,
  name,
  kind,
  destination,
  device,
  saving,
  onSave,
  t,
}: {
  readonly issuer: IssuerRow | undefined;
  readonly name: string;
  readonly kind: DocumentKind;
  readonly destination: KindRow["destination"];
  /** What this computer is called in words, never a fixed "Mac". */
  readonly device: string;
  readonly saving: boolean;
  readonly onSave: () => void;
  readonly t: T;
}) {
  const missing = issuer === undefined ? 0 : issuer.count - issuer.saved;
  return (
    <aside
      aria-labelledby="preview-title"
      className="flex min-w-0 flex-col gap-4 @min-desktop:sticky @min-desktop:top-8 @min-desktop:self-start"
    >
      <h2 id="preview-title" className={SECTION_TITLE_CLASS}>
        {t("documents.pane.title")}
      </h2>
      {issuer === undefined ? (
        <p className="m-0 text-ui text-muted-foreground">{t("documents.pane.pick")}</p>
      ) : (
        <div className="flex flex-wrap items-start gap-5 @min-desktop:flex-col">
          <DocumentSheet
            preview={issuer.preview}
            kind={kind}
            issuer={name}
            width={PANE_PAGE_WIDTH}
            className="w-44"
          />
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <p className="m-0 truncate text-body font-medium">{name}</p>
            <p className="m-0 text-ui text-muted-foreground">
              {t("documents.issuer.meta", { count: issuer.count })}
              {missing > 0 && ` · ${t("documents.issuer.onlyInGmail", { count: missing })}`}
            </p>
            {issuer.preview === null ? (
              <p className="m-0 text-ui text-muted-foreground">{t("documents.pane.later")}</p>
            ) : (
              <p className="m-0 text-caption text-muted-foreground">
                {t("documents.preview.note", { device })}
              </p>
            )}
            {destination !== null && (
              <p className="m-0 break-words text-caption text-muted-foreground">
                {t("documents.folder.current", { folder: destination.folder })}
              </p>
            )}
            {missing > 0 && (
              <Button
                variant="secondary"
                size="sm"
                className="mt-2 self-start"
                disabled={saving}
                onClick={onSave}
              >
                {t("documents.issuer.save", { count: missing })}
              </Button>
            )}
          </div>
        </div>
      )}
    </aside>
  );
}
