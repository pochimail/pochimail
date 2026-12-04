import { DEFAULT_DOCUMENT_LAYOUT } from "@pochimail/documents/model/layout";
import type { AttachmentCatalog } from "@pochimail/documents/ports/attachment-catalog";
import type { AttachmentSource } from "@pochimail/documents/ports/attachment-source";
import type { DocumentIndex } from "@pochimail/documents/ports/document-index";
import type { FolderWriter } from "@pochimail/documents/ports/folder-writer";
import type { SavedDocumentStore } from "@pochimail/documents/ports/saved-document-store";
import { FolderChoice } from "@pochimail/documents/use-cases/folder-choice";
import { IndexAttachments } from "@pochimail/documents/use-cases/index-attachments";
import { ListDocumentFiles } from "@pochimail/documents/use-cases/list-document-files";
import { ListDocumentGroups } from "@pochimail/documents/use-cases/list-document-groups";
import { ListDocuments } from "@pochimail/documents/use-cases/list-documents";
import { ListDuplicates } from "@pochimail/documents/use-cases/list-duplicates";
import { SaveDocuments } from "@pochimail/documents/use-cases/save-documents";
import { SaveSenderDocuments } from "@pochimail/documents/use-cases/save-sender-documents";
import { TidyDocuments } from "@pochimail/documents/use-cases/tidy-documents";
import { UntidyDocuments } from "@pochimail/documents/use-cases/untidy-documents";
import type { Clock } from "@pochimail/kernel/clock";
import type { IdGenerator } from "@pochimail/kernel/id-generator";
import { AccountId, type WorkspaceId } from "@pochimail/kernel/ids";
import type { Logger } from "@pochimail/logger/logger";
import type { EventBus } from "@pochimail/pipeline/event-bus";
import type { DomainEvent } from "@pochimail/workflows/events";
import type { WorkflowUnitOfWork } from "@pochimail/workflows/ports/unit-of-work";
import type { Handlers } from "#shared/ipc/server.ts";
import type { AppSettings, SettingsStore } from "#shared/settings.ts";
import { recordTidy } from "../common/tidy-commands.ts";
import { createDocumentLibraryProcedures } from "./document-library-procedures.ts";
import { indexAfterScan } from "./index-after-scan.ts";

/** What the Documents screen needs: where candidates and saves are recorded, the provider's attachments, the folder and its dialog. */
export interface DocumentAdapters {
  readonly index: DocumentIndex;
  readonly store: SavedDocumentStore;
  readonly catalog: AttachmentCatalog;
  readonly attachments: AttachmentSource;
  readonly writer: FolderWriter;
  /** Main shows the folder dialog: the folder, or null when the person cancelled. */
  readonly chooseFolder: () => Promise<string | null>;
}

interface DocumentProcedureDeps {
  readonly workspaceId: WorkspaceId;
  readonly list: ListDocuments;
  readonly save: SaveSenderDocuments;
  readonly folder: FolderChoice;
  /** Main shows the folder dialog and answers the folder, or null when the person cancelled. */
  readonly chooseFolder: () => Promise<string | null>;
}

type LibraryProcedures = ReturnType<typeof createDocumentLibraryProcedures>;
type Procedures = Pick<
  Handlers["procedures"],
  "documents.list" | "documents.chooseFolder" | "documents.save"
>;

/**
 * The Documents screen's procedures (#272). The list is the stored senders (no provider call); file names are read
 * from the provider while saving and never leave this process, to storage or to a log (ADR 0014).
 */
const createDocumentProcedures = (deps: DocumentProcedureDeps): Procedures => {
  const { workspaceId } = deps;
  const live = () => new AbortController().signal;
  return {
    "documents.list": async ({ accountIds, offset }) => {
      const ids = accountIds.map((id) => AccountId(id));
      const valid = ids.flatMap((id) => (id.ok ? [id.value] : []));
      const page = await deps.list.execute(workspaceId, {
        accountIds: valid,
        offset: offset ?? 0,
      });
      if (!page.ok) return { status: "failed" as const };
      const folder = await deps.folder.current(workspaceId);
      return {
        status: "ok" as const,
        items: page.value.senders.map((s) => ({
          accountId: s.accountId,
          senderKey: s.senderKey,
          domain: s.domain,
          messageId: s.latestMessageId,
          emails: s.count,
          lastAt: s.lastReceivedAt,
          saved: s.saved,
        })),
        nextOffset: page.value.nextOffset,
        folder: folder.ok ? folder.value : null,
      };
    },
    "documents.chooseFolder": async () => {
      const folder = await deps.chooseFolder();
      if (folder !== null) deps.folder.choose(workspaceId, folder);
      return { folder };
    },
    "documents.save": async ({ senders }) => {
      const parsed = senders.flatMap((sender) => {
        const accountId = AccountId(sender.accountId);
        return accountId.ok ? [{ accountId: accountId.value, senderKey: sender.senderKey }] : [];
      });
      const outcome = await deps.save.execute(workspaceId, parsed, live());
      if (outcome.ok) return { status: "done" as const, ...outcome.value };
      return outcome.error.code === "domain.invalid_state"
        ? { status: "no-folder" as const }
        : { status: "failed" as const };
    },
  };
};

/** The Documents use cases wired to the adapters it is given, behind their procedures, and the way back from a Tidy. */
export const composeDocumentProcedures = (deps: {
  readonly adapters: {
    readonly documents?: DocumentAdapters | undefined;
    readonly settings: Pick<SettingsStore, "get">;
    readonly logger: Logger;
  };
  readonly workspaceId: WorkspaceId;
  readonly clock: Clock;
  readonly ids: IdGenerator;
  readonly uow: WorkflowUnitOfWork;
  readonly bus: Pick<EventBus<DomainEvent>, "subscribe">;
}):
  | { procedures: Procedures & LibraryProcedures; untidy: (run: string) => Promise<boolean> }
  | undefined => {
  const { workspaceId, clock, uow } = deps;
  const documents = deps.adapters.documents;
  if (documents === undefined) return undefined;
  const folder = new FolderChoice({ store: documents.store });
  const source = documents.attachments;
  const setting = async (): Promise<AppSettings> => {
    const current = await deps.adapters.settings.get(workspaceId);
    if (!current.ok) throw current.error;
    return current.value;
  };
  const organization = {
    layout: async () => (await setting()).documentLayout ?? DEFAULT_DOCUMENT_LAYOUT,
    /** "Account 2", never the address: the folder name is stored with the file's path (ADR 0014). */
    accountFolder: async (accountId: AccountId) => {
      const accounts = await uow.reads.accounts.list(workspaceId);
      const at = accounts.ok ? accounts.value.findIndex((a) => a.id === accountId) : -1;
      return `Account ${at + 1}`;
    },
  };
  const save = new SaveDocuments({
    source,
    store: documents.store,
    catalog: documents.catalog,
    organization,
    writer: documents.writer,
    folder,
    clock,
  });
  const untidy = new UntidyDocuments({ store: documents.store, writer: documents.writer });
  const index = new IndexAttachments({ catalog: documents.catalog, source });
  indexAfterScan({ bus: deps.bus, index, workspaceId, logger: deps.adapters.logger });
  const procedures = {
    ...createDocumentProcedures({
      workspaceId,
      folder,
      chooseFolder: documents.chooseFolder,
      list: new ListDocuments({ index: documents.index }),
      save: new SaveSenderDocuments({ index: documents.index, source, save }),
    }),
    ...createDocumentLibraryProcedures({
      workspaceId,
      files: new ListDocumentFiles({ catalog: documents.catalog, source }),
      groups: new ListDocumentGroups({ catalog: documents.catalog }),
      duplicates: new ListDuplicates({ catalog: documents.catalog }),
      index,
      tidy: new TidyDocuments({
        store: documents.store,
        catalog: documents.catalog,
        writer: documents.writer,
        folder,
        organization,
      }),
      newRun: () => crypto.randomUUID(),
      recordTidy: async (run, messageIds) =>
        (await recordTidy({ workspaceId, uow, clock, ids: deps.ids, run, messageIds })).ok,
    }),
  };
  return {
    procedures,
    untidy: async (run) =>
      (await untidy.execute(workspaceId, run, new AbortController().signal)).ok,
  };
};
