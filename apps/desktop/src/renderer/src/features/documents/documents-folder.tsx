import type { DocumentKind } from "@pochimail/documents/model/document-kind";
import { Button } from "@pochimail/ui/components/button";
import { Icon } from "@pochimail/ui/components/icon";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { FolderControl, FolderText } from "#renderer/lib/folder-control.tsx";
import { type Kinds, savedIn } from "./documents-view.ts";
import type { useDocuments } from "./use-documents.ts";

function FolderGone({
  found,
  busy,
  onChoose,
}: {
  readonly found: Kinds;
  readonly busy: boolean;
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
      <Button variant="secondary" size="sm" disabled={busy} onClick={() => onChoose(gone.kind)}>
        {t("documents.default.again")}
      </Button>
    </div>
  );
}

function DefaultFolder({
  found,
  documents,
  busy,
}: {
  readonly found: Kinds;
  readonly documents: Pick<ReturnType<typeof useDocuments>, "chooseFolder">;
  readonly busy: boolean;
}) {
  const t = useT();
  const gone = found.unreachable;
  if (gone === null)
    return (
      <FolderControl
        folder={found.fallback}
        failed={documents.chooseFolder.isError}
        busy={busy}
        onChoose={() => documents.chooseFolder.mutate(null)}
      />
    );
  return (
    <FolderControl
      folder={gone.folder}
      failed
      busy={busy}
      onChoose={() => documents.chooseFolder.mutate(gone.kind)}
    >
      {t("documents.default.gone")}
    </FolderControl>
  );
}

export function DocumentsFolders({
  found,
  documents,
  busy,
  loading,
}: {
  readonly found: Kinds;
  readonly documents: Pick<ReturnType<typeof useDocuments>, "chooseFolder">;
  readonly busy: boolean;
  readonly loading: boolean;
}) {
  return (
    <>
      {!loading && <DefaultFolder found={found} documents={documents} busy={busy} />}
      <FolderGone
        found={found}
        busy={busy}
        onChoose={(kind) => documents.chooseFolder.mutate(kind)}
      />
    </>
  );
}
