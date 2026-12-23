import type { DocumentKind } from "@pochimail/documents/model/document-kind";
import { Button } from "@pochimail/ui/components/button";
import { type T, useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useQuery } from "@tanstack/react-query";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { useState } from "react";
import { FolderControl } from "#renderer/lib/folder-control.tsx";
import { PageBody } from "#renderer/lib/page-body.tsx";
import { otherTypesQuery } from "#renderer/lib/query/document-queries.ts";
import { SECTION_TITLE_CLASS } from "#renderer/lib/screen-heading.tsx";
import { useDeviceLabel } from "#renderer/lib/use-device-label.ts";
import { useWorkerClient } from "#renderer/lib/worker-context.tsx";
import { actionText, saysText } from "./documents-copy.ts";
import { DocumentsMasthead } from "./documents-masthead.tsx";
import { DocumentsStates } from "./documents-states.tsx";
import {
  type Action,
  loadStatus,
  pochiSays,
  saveGroups,
  sheetOf,
  shownKind,
  showsMeanwhile,
  summaryOf,
} from "./documents-view.ts";
import { Library } from "./library.tsx";
import { SaveDialog } from "./save-dialog.tsx";
import { useDocuments } from "./use-documents.ts";

const noteOf = (t: T, summary: ReturnType<typeof summaryOf> | undefined) => {
  if (summary === undefined || summary.count === 0) return undefined;
  const unread = summary.unread > 0 ? [t("documents.unread", { count: summary.unread })] : [];
  return [t("documents.found", { count: summary.count }), ...unread].join(" · ");
};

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
  const status = loadStatus({ noAccount: d.noAccount, failed: d.kinds.isError });
  const sheet = sheetOf({ status, found });
  const pochi = pochiSays({
    status,
    found,
    answer: d.lastSave,
    folderFailed: d.chooseFolder.isError,
    reading: d.scanning,
  });
  const busy = d.save.isPending || d.chooseFolder.isPending;
  const meanwhile = showsMeanwhile({ sheet, found, scanning: d.scanning });
  const chooseDefault = () => d.chooseFolder.mutate(null);
  const folder = found !== undefined && (
    <FolderControl
      folder={found.fallback}
      failed={d.chooseFolder.isError}
      busy={busy}
      onChoose={chooseDefault}
      t={t}
    />
  );
  const mailbox =
    d.provider === undefined ? t("documents.mailbox.any") : t(`accounts.provider.${d.provider}`);
  const on: Record<Exclude<Action, "none">, () => void> = {
    save: () => setConfirming(true),
    "choose-folder": chooseDefault,
    retry: () => void d.kinds.refetch(),
    "retry-save": d.retrySave,
  };
  const action = pochi.action === "none" ? undefined : pochi.action;
  const scope = (next: { kind?: DocumentKind; year?: string }) => {
    d.save.reset();
    if (!d.chooseFolder.isPending) d.chooseFolder.reset();
    void navigate({ to: ".", search: (previous) => ({ ...previous, year: undefined, ...next }) });
  };

  return (
    <main className="@container flex w-full flex-col">
      <DocumentsMasthead
        title={t("documents.title")}
        note={noteOf(t, summary)}
        pose={pochi.state}
        says={saysText(t, pochi.says)}
      >
        {action === undefined ? undefined : (
          <Button disabled={busy} onClick={on[action]}>
            {actionText(t, action, summary?.unsaved ?? 0)}
          </Button>
        )}
      </DocumentsMasthead>
      <PageBody page="documents">
        {!meanwhile && folder}
        {sheet !== "library" && (
          <DocumentsStates sheet={sheet} unread={summary?.unread ?? 0} t={t} />
        )}
        {sheet === "library" && found !== undefined && (
          <Library
            found={found}
            accountIds={d.accountIds}
            shown={shown}
            year={search.kind === shown ? search.year : undefined}
            mailbox={mailbox}
            meanwhile={
              meanwhile ? (
                <aside aria-labelledby="meanwhile-title" className="flex min-w-0 flex-col gap-3">
                  <h2 id="meanwhile-title" className={SECTION_TITLE_CLASS}>
                    {t("documents.meanwhile.title")}
                  </h2>
                  <p className="m-0 text-ui text-muted-foreground">
                    {t("documents.meanwhile.body")}
                  </p>
                  {folder}
                </aside>
              ) : undefined
            }
            saving={d.save.isPending}
            onScope={scope}
            onSave={(selection) => d.save.mutate(selection)}
            onChangeFolder={(kind) => d.chooseFolder.mutate(kind)}
            t={t}
          />
        )}
      </PageBody>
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
