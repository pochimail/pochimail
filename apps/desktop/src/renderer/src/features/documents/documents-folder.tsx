import type { DocumentKind } from "@pochimail/documents/model/document-kind";
import { Button } from "@pochimail/ui/components/button";
import { Icon } from "@pochimail/ui/components/icon";
import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { FolderControl, FolderText } from "#renderer/lib/folder-control.tsx";
import { type Kinds, savedIn } from "./documents-view.ts";
import type { useDocuments } from "./use-documents.ts";

function FolderGone({
  found,
  busy,
  onChoose,
  t,
}: {
  readonly found: Kinds;
  readonly busy: boolean;
  readonly onChoose: (kind: DocumentKind | null) => void;
  readonly t: T;
}) {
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
      <Button size="sm" disabled={busy} onClick={() => onChoose(gone.kind)}>
        {t("documents.default.again")}
      </Button>
    </div>
  );
}

function DefaultFolder({
  found,
  d,
  busy,
  t,
}: {
  readonly found: Kinds;
  readonly d: Pick<ReturnType<typeof useDocuments>, "chooseFolder">;
  readonly busy: boolean;
  readonly t: T;
}) {
  const gone = found.unreachable;
  if (gone === null)
    return (
      <FolderControl
        folder={found.fallback}
        failed={d.chooseFolder.isError}
        busy={busy}
        onChoose={() => d.chooseFolder.mutate(null)}
        t={t}
      />
    );
  return (
    <FolderControl
      folder={gone.folder}
      failed
      busy={busy}
      onChoose={() => d.chooseFolder.mutate(gone.kind)}
      t={t}
    >
      {t("documents.default.gone")}
    </FolderControl>
  );
}

export function DocumentsFolders({
  found,
  d,
  busy,
  loading,
  t,
}: {
  readonly found: Kinds;
  readonly d: Pick<ReturnType<typeof useDocuments>, "chooseFolder">;
  readonly busy: boolean;
  readonly loading: boolean;
  readonly t: T;
}) {
  return (
    <>
      {!loading && <DefaultFolder found={found} d={d} busy={busy} t={t} />}
      <FolderGone
        found={found}
        busy={busy}
        onChoose={(kind) => d.chooseFolder.mutate(kind)}
        t={t}
      />
    </>
  );
}
