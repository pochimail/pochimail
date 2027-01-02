import type { DocumentKind } from "@pochimail/documents/model/document-kind";
import { Button } from "@pochimail/ui/components/button";
import {
  Masthead,
  MastheadActs,
  MastheadDescription,
  MastheadHeader,
  MastheadTitle,
} from "@pochimail/ui/components/masthead";
import { type T, useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { useState } from "react";
import { PageBody } from "#renderer/lib/page-body.tsx";
import { PochiVoice } from "#renderer/lib/pochi-voice.tsx";
import { useDeviceLabel } from "#renderer/lib/use-device-label.ts";
import { actionText, saysText } from "./documents-copy.ts";
import { DocumentsFolders } from "./documents-folder.tsx";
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
  handlers,
}: {
  readonly pochi: Pochi;
  readonly unsaved: number;
  readonly busy: boolean;
  readonly handlers: Record<Exclude<Action, "none">, () => void>;
}) {
  const t = useT();
  const action = pochi.action;
  if (action === "none") return null;
  return (
    <MastheadActs>
      <Button disabled={busy} onClick={handlers[action]}>
        {actionText(t, action, unsaved)}
      </Button>
    </MastheadActs>
  );
}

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
  const status = loadStatus({ noAccount: documents.noAccount, failed: documents.kinds.isError });
  const shown = found === undefined ? undefined : shownKind(found.kinds, search.kind);
  const list = useDocumentFiles(documents.accountIds, shown);
  const sheet = documents.otherTypes.isLoading
    ? "loading"
    : sheetOf({ status, found, readFailed: documents.reading.failed });
  const note = noteOf(t, found);
  const pochi = pochiSays({
    status,
    found,
    answer: documents.lastSave,
    folderFailed: documents.chooseFolder.isError,
    reading: documents.scanning,
    readFailed: documents.reading.failed,
  });
  const busy =
    documents.save.isPending || documents.chooseFolder.isPending || documents.hide.isPending;
  const handlers: Record<Exclude<Action, "none">, () => void> = {
    save: () => setDialog("save"),
    "choose-folder": () => documents.chooseFolder.mutate(null),
    "choose-again": () => documents.chooseFolder.mutate(found?.unreachable?.kind ?? null),
    retry: () => {
      documents.reading.retry();
      void documents.kinds.refetch();
    },
    "retry-save": documents.retrySave,
  };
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
        <PochiVoice role="status" pose={pochi.state}>
          {saysText(t, pochi.says)}
        </PochiVoice>
        <PochiAction
          pochi={pochi}
          unsaved={summary?.unsaved ?? 0}
          busy={busy}
          handlers={handlers}
        />
      </Masthead>
      <PageBody page="documents">
        {found !== undefined && (
          <DocumentsFolders
            found={found}
            documents={documents}
            busy={busy}
            loading={sheet === "loading"}
          />
        )}
        {sheet !== "library" && <DocumentsStates sheet={sheet} unread={summary?.unread ?? 0} />}
        {sheet === "library" && found !== undefined && shown !== undefined && (
          <Library
            kinds={found.kinds}
            shown={shown}
            list={list}
            savingId={documents.save.isPending ? documents.save.variables?.fileId : undefined}
            blocked={busy || found.unreachable !== null}
            problemOf={(file) =>
              documents.save.variables?.fileId === file.id && documents.lastSave && !file.saved
                ? saysText(t, pochi.says)
                : undefined
            }
            onShow={show}
            onSave={(file) =>
              documents.save.mutate({ accountIds: [file.accountId], fileId: file.id })
            }
            onChangeFolder={(kind) => documents.chooseFolder.mutate(kind)}
          >
            {documents.otherTypes.data !== undefined && (
              <SmallPictures
                types={documents.otherTypes.data}
                offered={shown === "other"}
                documents={documents}
                onHide={() => setDialog("hide")}
              />
            )}
          </Library>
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
