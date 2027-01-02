import type { DocumentKind } from "@pochimail/documents/model/document-kind";
import {
  Masthead,
  MastheadDescription,
  MastheadHeader,
  MastheadTitle,
} from "@pochimail/ui/components/masthead";
import { type T, useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { useState } from "react";
import { PageBody } from "#renderer/lib/page-body.tsx";
import { PageSay } from "#renderer/lib/page-say.tsx";
import { UnreadState } from "#renderer/lib/unread-state.tsx";
import { useDeviceLabel } from "#renderer/lib/use-device-label.ts";
import { DefaultFolder, FolderGone } from "./documents-folder.tsx";
import { LoadingSheet, NoDocuments, ReadingNext } from "./documents-states.tsx";
import {
  type Kinds,
  loadStatus,
  saveGroups,
  sheetOf,
  shownKind,
  summaryOf,
} from "./documents-view.ts";
import { FileSaves, fileSavesOf } from "./file-save.ts";
import { HideDialog } from "./hide-dialog.tsx";
import { Library } from "./library.tsx";
import { SaveDialog } from "./save-dialog.tsx";
import { SmallPictures } from "./small-pictures.tsx";
import { useDocumentFiles } from "./use-document-files.ts";
import { useDocuments } from "./use-documents.ts";
import { useDocumentsBanner } from "./use-documents-banner.ts";

const noteOf = (t: T, found: Kinds | undefined) =>
  found === undefined || found.unread === 0
    ? undefined
    : t("documents.unread", { count: found.unread });

type Dialog = "save" | "hide" | null;

function DocumentsDialogs({
  documents,
  found,
  dialog,
  onClose,
}: {
  readonly documents: Pick<
    ReturnType<typeof useDocuments>,
    "otherTypes" | "hide" | "save" | "chooseFolder"
  >;
  readonly found: Kinds | undefined;
  readonly dialog: Dialog;
  readonly onClose: () => void;
}) {
  const device = useDeviceLabel();
  const types = documents.otherTypes.data;
  if (dialog === "save" && found !== undefined)
    return (
      <SaveDialog
        groups={saveGroups(found.kinds)}
        count={summaryOf(found).unsaved}
        hidden={types?.hidden ?? 0}
        device={device}
        saving={documents.save.isPending}
        onSave={() => documents.save.mutate({}, { onSettled: onClose })}
        onChange={(kind) => documents.chooseFolder.mutate(kind)}
        onCancel={onClose}
      />
    );
  if (dialog === "hide")
    return (
      <HideDialog
        count={types?.counts["small-picture"] ?? 0}
        hiding={documents.hide.isPending}
        onHide={() => documents.hide.mutate(undefined, { onSettled: onClose })}
        onCancel={onClose}
      />
    );
  return null;
}

export function DocumentsPage() {
  const t = useT();
  const navigate = useNavigate();
  const search = useSearch({ strict: false });
  const documents = useDocuments();
  const [dialog, setDialog] = useState<Dialog>(null);

  const found = documents.kinds.data;
  const summary = found === undefined ? undefined : summaryOf(found);
  const status = loadStatus(documents.kinds.isError);
  const shown = found === undefined ? undefined : shownKind(found.kinds, search.kind);
  const list = useDocumentFiles(documents.accountIds, shown);
  const sheet = documents.otherTypes.isLoading
    ? "loading"
    : sheetOf({ status, found, readFailed: documents.reading.failed });
  const note = noteOf(t, found);
  const { says, problem, busy } = useDocumentsBanner(documents, () => setDialog("save"));
  const saveOf = fileSavesOf(documents, {
    blocked: busy || Boolean(found?.unreachable),
    problem,
  });
  const show = (kind: DocumentKind) => {
    documents.save.reset();
    if (!documents.chooseFolder.isPending) documents.chooseFolder.reset();
    void navigate({ to: ".", search: (previous) => ({ ...previous, kind }) });
  };

  return (
    <main className="@container flex w-full flex-col">
      <Masthead universe="documents">
        <MastheadHeader>
          <MastheadTitle>{t("documents.title")}</MastheadTitle>
          {note !== undefined && <MastheadDescription>{note}</MastheadDescription>}
        </MastheadHeader>
        <PageSay state={says} />
      </Masthead>
      <PageBody page="documents">
        {found !== undefined && sheet !== "loading" && (
          <DefaultFolder found={found} chooseFolder={documents.chooseFolder} disabled={busy} />
        )}
        {found !== undefined && (
          <FolderGone
            found={found}
            disabled={busy}
            onChoose={(kind) => documents.chooseFolder.mutate(kind)}
          />
        )}
        {sheet === "loading" && <LoadingSheet />}
        {sheet === "reading" && <ReadingNext unread={summary?.unread ?? 0} />}
        {sheet === "error" && <UnreadState object="cabinet" />}
        {sheet === "empty" && <NoDocuments />}
        {sheet === "library" && found !== undefined && shown !== undefined && (
          <FileSaves value={saveOf}>
            <Library
              kinds={found.kinds}
              shown={shown}
              list={list}
              onShow={show}
              onChangeFolder={(kind) => documents.chooseFolder.mutate(kind)}
            >
              {documents.otherTypes.data !== undefined && (
                <SmallPictures
                  count={shown === "other" ? documents.otherTypes.data.counts["small-picture"] : 0}
                  lastHide={documents.otherTypes.data.lastHide}
                  documents={documents}
                  onHide={() => setDialog("hide")}
                />
              )}
            </Library>
          </FileSaves>
        )}
      </PageBody>
      <DocumentsDialogs
        documents={documents}
        found={found}
        dialog={dialog}
        onClose={() => setDialog(null)}
      />
    </main>
  );
}
