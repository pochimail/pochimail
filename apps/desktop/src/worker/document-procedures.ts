import type { AttachmentSource } from "@pochimail/documents/ports/attachment-source";
import type { DocumentIndex } from "@pochimail/documents/ports/document-index";
import type { FolderWriter } from "@pochimail/documents/ports/folder-writer";
import type { SavedDocumentStore } from "@pochimail/documents/ports/saved-document-store";
import { FolderChoice } from "@pochimail/documents/use-cases/folder-choice";
import { ListDocuments } from "@pochimail/documents/use-cases/list-documents";
import { SaveDocuments } from "@pochimail/documents/use-cases/save-documents";
import type { Clock } from "@pochimail/kernel/clock";
import { AccountId, type WorkspaceId } from "@pochimail/kernel/ids";
import type { Handlers } from "../shared/ipc/server.ts";

/** What the Documents screen needs: where candidates and saves are recorded, the provider's attachments, the folder and its dialog. */
export interface DocumentAdapters {
  readonly index: DocumentIndex;
  readonly store: SavedDocumentStore;
  readonly attachments: AttachmentSource;
  readonly writer: FolderWriter;
  /** Main shows the folder dialog: the folder, or null when the person cancelled. */
  readonly chooseFolder: () => Promise<string | null>;
}

interface DocumentProcedureDeps {
  readonly workspaceId: WorkspaceId;
  readonly list: ListDocuments;
  readonly save: SaveDocuments;
  readonly folder: FolderChoice;
  /** Main shows the folder dialog and answers the folder, or null when the person cancelled. */
  readonly chooseFolder: () => Promise<string | null>;
}

type Procedures = Pick<
  Handlers["procedures"],
  "documents.list" | "documents.chooseFolder" | "documents.save"
>;

/**
 * The Documents screen's procedures (#272). Names are read from the provider on each call and go back in the
 * answer only: nothing here writes one to storage or to a log (ADR 0014).
 */
const createDocumentProcedures = (deps: DocumentProcedureDeps): Procedures => {
  const { workspaceId } = deps;
  const live = () => new AbortController().signal;
  return {
    "documents.list": async ({ accountIds, offset }) => {
      const ids = accountIds.map((id) => AccountId(id));
      const valid = ids.flatMap((id) => (id.ok ? [id.value] : []));
      const page = await deps.list.execute(
        workspaceId,
        { accountIds: valid, offset: offset ?? 0 },
        live(),
      );
      if (!page.ok) {
        return page.error.code === "provider.offline"
          ? { status: "offline" as const }
          : { status: "failed" as const };
      }
      const folder = await deps.folder.current(workspaceId);
      return {
        status: "ok" as const,
        items: page.value.items.map((item) => ({ ...item })),
        nextOffset: page.value.nextOffset,
        folder: folder.ok ? folder.value : null,
      };
    },
    "documents.chooseFolder": async () => {
      const folder = await deps.chooseFolder();
      if (folder !== null) deps.folder.choose(workspaceId, folder);
      return { folder };
    },
    "documents.save": async ({ items }) => {
      const parsed = items.flatMap((item) => {
        const accountId = AccountId(item.accountId);
        return accountId.ok ? [{ accountId: accountId.value, id: item.id }] : [];
      });
      const outcome = await deps.save.execute(workspaceId, parsed, live());
      if (outcome.ok) return { status: "done" as const, ...outcome.value };
      return outcome.error.code === "domain.invalid_state"
        ? { status: "no-folder" as const }
        : { status: "failed" as const };
    },
  };
};

/** The Documents use cases wired to the adapters it is given, behind their procedures. */
export const composeDocumentProcedures = (deps: {
  readonly workspaceId: WorkspaceId;
  readonly clock: Clock;
  readonly documents: DocumentAdapters;
}): Procedures => {
  const { documents, workspaceId, clock } = deps;
  const folder = new FolderChoice({ store: documents.store });
  const source = documents.attachments;
  return createDocumentProcedures({
    workspaceId,
    folder,
    chooseFolder: documents.chooseFolder,
    list: new ListDocuments({ index: documents.index, source, store: documents.store }),
    save: new SaveDocuments({
      source,
      store: documents.store,
      writer: documents.writer,
      folder,
      clock,
    }),
  });
};
