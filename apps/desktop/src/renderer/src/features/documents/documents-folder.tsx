import type { DocumentKind } from "@pochimail/documents/model/document-kind";
import { Button } from "@pochimail/ui/components/button";
import { Icon } from "@pochimail/ui/components/icon";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import {
  FolderControl,
  FolderPath,
  FolderText,
  folderLabel,
} from "#renderer/lib/folder-control.tsx";
import { type Kinds, savedIn } from "./documents-view.ts";
import type { useDocuments } from "./use-documents.ts";

export function FolderGone({
  found,
  disabled,
  onChoose,
}: {
  readonly found: Kinds;
  readonly disabled: boolean;
  readonly onChoose: (kind: DocumentKind | null) => void;
}) {
  const t = useT();
  const gone = found.unreachable;
  if (gone === null) return null;
  return (
    <div
      role="alert"
      className="flex min-w-0 flex-wrap items-center gap-3 rounded-2xl border border-dashed border-ink-3 px-4 py-3 text-ui"
    >
      <span className="grid size-7.5 shrink-0 place-items-center rounded-xl border border-dashed border-ink-2">
        <Icon name="folder" className="size-4" />
      </span>
      <span className="min-w-48 flex-1 break-words">
        <FolderText
          path={gone.folder}
          say={(folder) =>
            t("documents.gone.notice", { folder, count: savedIn(found.kinds, gone.folder) })
          }
        />
      </span>
      <Button variant="secondary" size="sm" disabled={disabled} onClick={() => onChoose(gone.kind)}>
        {t("documents.default.again")}
      </Button>
    </div>
  );
}

/** Where documents are saved, and the way to change it. */
export function DefaultFolder({
  found,
  chooseFolder,
  disabled,
}: {
  readonly found: Kinds;
  readonly chooseFolder: ReturnType<typeof useDocuments>["chooseFolder"];
  readonly disabled: boolean;
}) {
  const t = useT();
  const gone = found.unreachable;
  const folder = gone === null ? found.fallback : gone.folder;
  const again = gone !== null || chooseFolder.isError;
  return (
    <FolderControl className={again || folder === null ? "border-dashed border-ink-3" : undefined}>
      <span className="text-muted-foreground">
        {gone === null ? folderLabel(folder, t) : t("documents.default.gone")}
      </span>
      {folder !== null && <FolderPath folder={folder} />}
      <Button
        variant="secondary"
        size="sm"
        disabled={disabled}
        onClick={() => chooseFolder.mutate(gone?.kind ?? null)}
      >
        {again ? t("documents.default.again") : t("documents.default.pick")}
      </Button>
    </FolderControl>
  );
}
