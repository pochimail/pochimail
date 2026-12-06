import type { DocumentKind } from "@pochimail/documents/model/document-kind";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { cn } from "@pochimail/ui/lib/utils";
import { useQuery } from "@tanstack/react-query";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { useState } from "react";
import { otherTypesQuery } from "#renderer/lib/query/document-queries.ts";
import { PAGE_MAIN_CLASS } from "#renderer/lib/screen-heading.tsx";
import { useDeviceLabel } from "#renderer/lib/use-device-label.ts";
import { useWorkerClient } from "#renderer/lib/worker-context.tsx";
import { DocumentsHeader } from "./documents-header.tsx";
import { loadStatus, pochiSays, saveGroups, shownKind, summaryOf } from "./documents-view.ts";
import { Library } from "./library.tsx";
import { SaveDialog } from "./save-dialog.tsx";
import { useDocuments } from "./use-documents.ts";

/**
 * The Documents library: Pochi's one line and its one action, the six kinds with where each is saved, the issuers of
 * the shown kind by month, and the details of one. Counts, months and folders come from the store; a picture saved on
 * this device is drawn here, else the kind's glyph stands in (ADR 0022). The kind and the year are in the URL.
 */
export function DocumentsPage() {
  const t = useT();
  const navigate = useNavigate();
  const device = useDeviceLabel();
  const search = useSearch({ strict: false });
  const d = useDocuments();
  const client = useWorkerClient();
  const [confirming, setConfirming] = useState(false);
  const hidden = useQuery(otherTypesQuery(client, d.accountIds)).data?.hidden ?? 0;

  const found = d.kinds.data;
  const summary = found === undefined ? undefined : summaryOf(found);
  const shown = found === undefined ? undefined : shownKind(found.kinds, search.kind);
  const pochi = pochiSays({
    status: loadStatus({ noAccount: d.noAccount, failed: d.kinds.isError }),
    found,
    answer: d.lastSave,
    folderFailed: d.chooseFolder.isError,
  });
  const scope = (next: { kind?: DocumentKind; year?: string }) => {
    d.save.reset();
    if (!d.chooseFolder.isPending) d.chooseFolder.reset();
    void navigate({ to: ".", search: (previous) => ({ ...previous, year: undefined, ...next }) });
  };

  return (
    <main className={cn(PAGE_MAIN_CLASS, "@container")}>
      <DocumentsHeader
        found={found}
        summary={summary}
        pochi={pochi}
        busy={d.save.isPending || d.chooseFolder.isPending}
        on={{
          save: () => setConfirming(true),
          "choose-folder": () => d.chooseFolder.mutate(null),
          retry: () => void d.kinds.refetch(),
          "retry-save": d.retrySave,
        }}
        onChangeDefault={() => d.chooseFolder.mutate(null)}
        t={t}
      />
      {found !== undefined && summary !== undefined && summary.count > 0 && (
        <Library
          found={found}
          accountIds={d.accountIds}
          shown={shown}
          year={search.kind === shown ? search.year : undefined}
          saving={d.save.isPending}
          onScope={scope}
          onSave={(selection) => d.save.mutate(selection)}
          onChangeFolder={(kind) => d.chooseFolder.mutate(kind)}
          t={t}
        />
      )}
      {confirming && found !== undefined && summary !== undefined && (
        <SaveDialog
          groups={saveGroups(found.kinds)}
          count={summary.unsaved}
          hidden={hidden}
          device={device}
          saving={d.save.isPending}
          onSave={() => d.save.mutate({}, { onSettled: () => setConfirming(false) })}
          onChange={(kind) => d.chooseFolder.mutate(kind)}
          onCancel={() => setConfirming(false)}
          t={t}
        />
      )}
    </main>
  );
}
