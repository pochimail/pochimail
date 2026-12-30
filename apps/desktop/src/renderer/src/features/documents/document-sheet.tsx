import { parseDocumentId } from "@pochimail/documents/model/saved-document";
import { Button } from "@pochimail/ui/components/button";
import { Icon } from "@pochimail/ui/components/icon";
import { Sheet, SheetContent, SheetDescription } from "@pochimail/ui/components/sheet";
import { toast } from "@pochimail/ui/components/sonner";
import { useLocale, useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { FolderText } from "#renderer/lib/folder-control.tsx";
import { logFailure } from "#renderer/lib/log-failure.ts";
import { PanelHead } from "#renderer/lib/panel-head.tsx";
import { Facts, PANEL_FOOT } from "#renderer/lib/panel-parts.tsx";
import { useOpenEmail } from "#renderer/lib/use-open-email.ts";
import { fullDayOf } from "./documents-copy.ts";
import type { DocumentRow, KindRow } from "./documents-view.ts";

const folderOf = (path: string) =>
  path.slice(0, Math.max(path.lastIndexOf("/"), path.lastIndexOf("\\")));

export type SaveState = {
  readonly saving: boolean;
  readonly blocked: boolean;
  /** Why the last save of this file did not happen. */
  readonly problem: string | undefined;
  readonly onSave: () => void;
};

export function DocumentSheet({
  file,
  sender,
  destination,
  save,
  onClose,
}: {
  readonly file: DocumentRow;
  readonly sender: string;
  readonly destination: KindRow["destination"];
  readonly save: SaveState;
  readonly onClose: () => void;
}) {
  const t = useT();
  const locale = useLocale();
  const openEmail = useOpenEmail()(file.accountId, parseDocumentId(file.id)?.messageId);
  const { path } = file;
  const chosen = destination?.own ? destination.folder : undefined;
  const folder = path === null ? chosen : folderOf(path);
  const facts: (readonly [string, React.ReactNode])[] = [
    [t("documents.panel.file"), t(file.saved ? "documents.row.saved" : "documents.row.unsaved")],
  ];
  if (folder !== undefined)
    facts.unshift([
      t("documents.panel.folder"),
      <FolderText key="folder" path={folder} say={(text) => text} />,
    ]);
  const show = (at: string) =>
    void window.pochimail.showInFinder(at).catch((error) => {
      logFailure("folder.show", error);
      toast.error(t("documents.file.showFailed"));
    });
  return (
    <Sheet open onOpenChange={(open) => !open && onClose()}>
      <SheetContent withClose={false}>
        <PanelHead title={sender} />
        <SheetDescription className="-mt-3">{fullDayOf(locale, file.receivedAt)}</SheetDescription>
        <Facts rows={facts} />
        <div className={PANEL_FOOT}>
          {save.problem !== undefined && (
            <p role="alert" className="m-0 text-ui">
              {save.problem}
            </p>
          )}
          <div className="flex flex-wrap justify-end gap-2">
            {openEmail !== null && (
              <Button variant="secondary" onClick={openEmail}>
                {t("section.panel.gmail")}
                <Icon name="ext" className="size-4" />
              </Button>
            )}
            {/* One button that changes, so saving from the keyboard does not lose the focus. */}
            {path === null ? (
              <Button
                key="file"
                aria-disabled={save.blocked}
                onClick={() => {
                  if (!save.blocked) save.onSave();
                }}
              >
                {save.saving ? t("documents.confirm.saving") : t("documents.row.save")}
              </Button>
            ) : (
              <Button key="file" variant="secondary" onClick={() => show(path)}>
                {t("documents.panel.show")}
              </Button>
            )}
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
