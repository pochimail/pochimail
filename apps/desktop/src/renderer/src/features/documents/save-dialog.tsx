import type { DocumentKind } from "@pochimail/documents/model/document-kind";
import { DEFAULT_DOCUMENT_LAYOUT } from "@pochimail/documents/model/layout";
import { placementOf } from "@pochimail/documents/policies/placement";
import { Button } from "@pochimail/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@pochimail/ui/components/dialog";
import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { FolderIcon } from "lucide-react";
import type { SaveGroup } from "./documents-view.ts";

/** A file name as a save would give it, for the confirmation to show the pattern: the one rule that names files. */
const exampleName = (kind: DocumentKind) =>
  placementOf({
    layout: DEFAULT_DOCUMENT_LAYOUT,
    kind,
    domain: "harbor.example",
    receivedAt: "2026-03-12T00:00:00.000Z",
    extension: "pdf",
    accountFolder: "",
  }).fileName;

/** The one confirmation before documents are copied: by destination, with Change per destination, and what the files will be called. */
export function SaveDialog({
  groups,
  count,
  hidden,
  device,
  saving,
  onSave,
  onChange,
  onCancel,
  t,
}: {
  readonly groups: readonly SaveGroup[];
  readonly count: number;
  /** Small pictures the person hid: left out of the save, and said so. */
  readonly hidden: number;
  readonly device: string;
  readonly saving: boolean;
  readonly onSave: () => void;
  /** Change the folder of a kind, or the default folder for `null`. */
  readonly onChange: (kind: DocumentKind | null) => void;
  readonly onCancel: () => void;
  readonly t: T;
}) {
  const first = groups[0]?.counts[0]?.kind ?? "invoice";
  return (
    <Dialog open onOpenChange={(open) => (open ? undefined : onCancel())}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <span className="text-caption text-muted-foreground">{t("documents.confirm.from")}</span>
          <DialogTitle>{t("documents.confirm.title", { count, device })}</DialogTitle>
        </DialogHeader>
        <ul className="m-0 flex min-w-0 list-none flex-col divide-y divide-border border-y border-border p-0">
          {groups.map((group) => (
            <li key={group.kind ?? "default"} className="flex items-start gap-3 py-3">
              <FolderIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-ink-2" />
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="flex min-w-0 items-baseline gap-2 font-medium">
                  <span className="truncate" title={group.folder}>
                    {group.folder}
                  </span>
                  {group.kind === null && (
                    <span className="shrink-0 text-caption font-normal text-muted-foreground">
                      {t("documents.confirm.default")}
                    </span>
                  )}
                </span>
                <span className="text-ui text-muted-foreground">
                  {group.counts
                    .map((each) =>
                      t("documents.confirm.kind", {
                        kind: t(`documents.kind.${each.kind}`),
                        count: each.unsaved,
                      }),
                    )
                    .join(" · ")}
                </span>
              </div>
              <Button
                variant="link"
                size="sm"
                className="h-auto min-h-0 p-0"
                onClick={() => onChange(group.kind)}
              >
                {t("documents.change")}
              </Button>
            </li>
          ))}
        </ul>
        <DialogDescription className="m-0 text-ui text-muted-foreground">
          {t("documents.confirm.note", { example: exampleName(first) })}
        </DialogDescription>
        {hidden > 0 && (
          <p className="m-0 text-ui text-muted-foreground">
            {t("documents.confirm.hidden", { count: hidden })}
          </p>
        )}
        <DialogFooter>
          <Button variant="secondary" disabled={saving} onClick={onCancel}>
            {t("documents.confirm.cancel")}
          </Button>
          <Button disabled={saving} onClick={onSave}>
            {saving ? t("documents.confirm.saving") : t("documents.save", { count })}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
