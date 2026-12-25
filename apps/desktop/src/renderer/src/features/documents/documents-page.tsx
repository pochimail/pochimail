import type { DocumentKind } from "@pochimail/documents/model/document-kind";
import { Button } from "@pochimail/ui/components/button";
import { type T, useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { useState } from "react";
import { PageBody } from "#renderer/lib/page-body.tsx";
import { useDeviceLabel } from "#renderer/lib/use-device-label.ts";
import { actionText, saysText } from "./documents-copy.ts";
import { DocumentsFolders } from "./documents-folder.tsx";
import { DocumentsMasthead } from "./documents-masthead.tsx";
import { DocumentsStates } from "./documents-states.tsx";
import {
  type Action,
  type Kinds,
  loadStatus,
  type Pochi,
  pochiSays,
  saveGroups,
  sheetOf,
  shownKind,
  summaryOf,
} from "./documents-view.ts";
import { HideDialog } from "./hide-dialog.tsx";
import { Library } from "./library.tsx";
import { SaveDialog } from "./save-dialog.tsx";
import { SmallPictures } from "./small-pictures.tsx";
import { useDocumentFiles } from "./use-document-files.ts";
import { useDocuments } from "./use-documents.ts";

const noteOf = (t: T, found: Kinds | undefined) =>
  found === undefined || found.unread === 0
    ? undefined
    : t("documents.unread", { count: found.unread });

function PochiAction({
  pochi,
  unsaved,
  busy,
  on,
  t,
}: {
  readonly pochi: Pochi;
  readonly unsaved: number;
  readonly busy: boolean;
  readonly on: Record<Exclude<Action, "none">, () => void>;
  readonly t: T;
}) {
  const action = pochi.action;
  if (action === "none") return null;
  return (
    <Button disabled={busy} onClick={on[action]}>
      {actionText(t, action, unsaved)}
    </Button>
  );
}

function DocumentsDialogs({
  d,
  found,
  confirming,
  hiding,
  onClose,
  t,
}: {
  readonly d: Pick<
    ReturnType<typeof useDocuments>,
    "otherTypes" | "hide" | "save" | "chooseFolder"
  >;
  readonly found: Kinds | undefined;
  readonly confirming: boolean;
  readonly hiding: boolean;
  readonly onClose: () => void;
  readonly t: T;
}) {
  const device = useDeviceLabel();
  const types = d.otherTypes.data;
  if (confirming && found !== undefined)
    return (
      <SaveDialog
        groups={saveGroups(found.kinds)}
        count={summaryOf(found).unsaved}
        hidden={types?.hidden ?? 0}
        device={device}
        saving={d.save.isPending}
        onSave={() => d.save.mutate({}, { onSettled: onClose })}
        onChange={(kind) => d.chooseFolder.mutate(kind)}
        onCancel={onClose}
        t={t}
      />
    );
  if (hiding)
    return (
      <HideDialog
        count={types?.counts["small-picture"] ?? 0}
        hiding={d.hide.isPending}
        onHide={() => d.hide.mutate(undefined, { onSettled: onClose })}
        onCancel={onClose}
        t={t}
      />
    );
  return null;
}

export function DocumentsPage() {
  const t = useT();
  const navigate = useNavigate();
  const search = useSearch({ strict: false });
  const d = useDocuments();
  const [confirming, setConfirming] = useState(false);
  const [hiding, setHiding] = useState(false);

  const found = d.kinds.data;
  const summary = found === undefined ? undefined : summaryOf(found);
  const status = loadStatus({ noAccount: d.noAccount, failed: d.kinds.isError });
  const shown = found === undefined ? undefined : shownKind(found.kinds, search.kind);
  const list = useDocumentFiles(d.accountIds, shown);
  const sheet = d.otherTypes.isLoading
    ? "loading"
    : sheetOf({ status, found, readFailed: d.reading.failed });
  const pochi = pochiSays({
    status,
    found,
    answer: d.lastSave,
    folderFailed: d.chooseFolder.isError,
    reading: d.scanning,
    readFailed: d.reading.failed,
  });
  const busy = d.save.isPending || d.chooseFolder.isPending || d.hide.isPending;
  const on: Record<Exclude<Action, "none">, () => void> = {
    save: () => setConfirming(true),
    "choose-folder": () => d.chooseFolder.mutate(null),
    "choose-again": () => d.chooseFolder.mutate(found?.unreachable?.kind ?? null),
    retry: () => {
      d.reading.retry();
      void d.kinds.refetch();
    },
    "retry-save": d.retrySave,
  };
  const show = (kind: DocumentKind) => {
    d.save.reset();
    if (!d.chooseFolder.isPending) d.chooseFolder.reset();
    void navigate({ to: ".", search: (previous) => ({ ...previous, kind }) });
  };

  return (
    <main className="@container flex w-full flex-col">
      <DocumentsMasthead
        title={t("documents.title")}
        note={noteOf(t, found)}
        pose={pochi.state}
        says={saysText(t, pochi.says)}
      >
        {pochi.action === "none" ? undefined : (
          <PochiAction pochi={pochi} unsaved={summary?.unsaved ?? 0} busy={busy} on={on} t={t} />
        )}
      </DocumentsMasthead>
      <PageBody page="documents">
        {found !== undefined && (
          <DocumentsFolders found={found} d={d} busy={busy} loading={sheet === "loading"} t={t} />
        )}
        {sheet !== "library" && (
          <DocumentsStates sheet={sheet} unread={summary?.unread ?? 0} t={t} />
        )}
        {sheet === "library" && found !== undefined && shown !== undefined && (
          <Library
            found={found}
            shown={shown}
            list={list}
            other={
              d.otherTypes.data !== undefined && (
                <SmallPictures
                  types={d.otherTypes.data}
                  offered={shown === "other"}
                  d={d}
                  onHide={() => setHiding(true)}
                  t={t}
                />
              )
            }
            savingId={d.save.isPending ? d.save.variables?.fileId : undefined}
            blocked={busy || found.unreachable !== null}
            onShow={show}
            onSave={(file) => d.save.mutate({ accountIds: [file.accountId], fileId: file.id })}
            onChangeFolder={(kind) => d.chooseFolder.mutate(kind)}
            t={t}
          />
        )}
      </PageBody>
      <DocumentsDialogs
        d={d}
        found={found}
        confirming={confirming}
        hiding={hiding}
        onClose={() => {
          setConfirming(false);
          setHiding(false);
        }}
        t={t}
      />
    </main>
  );
}
