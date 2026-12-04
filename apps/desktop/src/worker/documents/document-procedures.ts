import { DEFAULT_DOCUMENT_LAYOUT } from "@pochimail/documents/model/layout";
import type { AttachmentCatalog } from "@pochimail/documents/ports/attachment-catalog";
import type { AttachmentSource } from "@pochimail/documents/ports/attachment-source";
import type { FolderWriter } from "@pochimail/documents/ports/folder-writer";
import type { SavedDocumentStore } from "@pochimail/documents/ports/saved-document-store";
import { IndexAttachments } from "@pochimail/documents/use-cases/index-attachments";
import { ListDocumentFiles } from "@pochimail/documents/use-cases/list-document-files";
import { ListDocumentIssuers } from "@pochimail/documents/use-cases/list-document-issuers";
import { ListDocumentKinds } from "@pochimail/documents/use-cases/list-document-kinds";
import { ListDuplicates } from "@pochimail/documents/use-cases/list-duplicates";
import { ReadSavedDocument } from "@pochimail/documents/use-cases/read-saved-document";
import { ResolveDestinations } from "@pochimail/documents/use-cases/resolve-destinations";
import { SaveDocuments } from "@pochimail/documents/use-cases/save-documents";
import { SaveUnsavedDocuments } from "@pochimail/documents/use-cases/save-unsaved-documents";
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
import { accountIdsOf } from "./account-ids.ts";
import { createDocumentLibraryProcedures } from "./document-library-procedures.ts";
import { indexAfterScan } from "./index-after-scan.ts";

/** What the Documents screen needs: where candidates and saves are recorded, the provider's attachments, the folders and their dialog. */
export interface DocumentAdapters {
  readonly store: SavedDocumentStore;
  readonly catalog: AttachmentCatalog;
  readonly attachments: AttachmentSource;
  readonly writer: FolderWriter;
  /** Main shows the folder dialog: the folder, or null when the person cancelled. */
  readonly chooseFolder: () => Promise<string | null>;
}

interface DocumentProcedureDeps {
  readonly workspaceId: WorkspaceId;
  readonly kinds: ListDocumentKinds;
  readonly issuers: ListDocumentIssuers;
  readonly preview: ReadSavedDocument;
  readonly save: SaveUnsavedDocuments;
  readonly chooseFolder: () => Promise<string | null>;
}

type LibraryProcedures = ReturnType<typeof createDocumentLibraryProcedures>;
type Procedures = Pick<
  Handlers["procedures"],
  | "documents.kinds"
  | "documents.issuers"
  | "documents.preview"
  | "documents.chooseFolder"
  | "documents.save"
>;

/**
 * The Documents screen's procedures. Counts, years and issuers come from the store (no provider call); file names
 * are read from the provider while saving and never leave this process, to storage or to a log (ADR 0014).
 */
const createDocumentProcedures = (deps: DocumentProcedureDeps): Procedures => {
  const { workspaceId } = deps;
  const live = () => new AbortController().signal;
  return {
    "documents.kinds": async ({ accountIds }) => {
      const found = await deps.kinds.execute(workspaceId, accountIdsOf(accountIds));
      if (!found.ok) throw found.error;
      return { ...found.value, kinds: [...found.value.kinds] };
    },
    "documents.issuers": async ({ accountIds, kind, year, offset }) => {
      const page = await deps.issuers.execute(
        workspaceId,
        { accountIds: accountIdsOf(accountIds), kind, year },
        { offset: offset ?? 0 },
      );
      if (!page.ok) throw page.error;
      return {
        ...page.value,
        years: [...page.value.years],
        issuers: page.value.issuers.map((issuer) => ({
          ...issuer,
          months: [...issuer.months],
        })),
      };
    },
    "documents.preview": async ({ accountId, id }) => {
      const owner = AccountId(accountId);
      if (!owner.ok) return { status: "none" as const };
      const read = await deps.preview.execute(workspaceId, { accountId: owner.value, id });
      if (!read.ok) throw read.error;
      if (read.value === null) return { status: "none" as const };
      return {
        status: "ok" as const,
        format: read.value.format,
        base64: Buffer.from(read.value.bytes).toString("base64"),
      };
    },
    "documents.chooseFolder": async () => ({ folder: await deps.chooseFolder() }),
    "documents.save": async ({ accountIds, kind, domain, datePrefix }) => {
      const outcome = await deps.save.execute(
        workspaceId,
        { accountIds: accountIdsOf(accountIds), kind, domain, datePrefix },
        live(),
      );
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
  const source = documents.attachments;
  const setting = async (): Promise<AppSettings> => {
    const current = await deps.adapters.settings.get(workspaceId);
    if (!current.ok) throw current.error;
    return current.value;
  };
  const organization = {
    layout: async () => (await setting()).documentLayout ?? DEFAULT_DOCUMENT_LAYOUT,
    folders: async () => (await setting()).documentFolders,
    /** "Account 2", never the address: the folder name is stored with the file's path (ADR 0014). */
    accountFolder: async (accountId: AccountId) => {
      const accounts = await uow.reads.accounts.list(workspaceId);
      const at = accounts.ok ? accounts.value.findIndex((a) => a.id === accountId) : -1;
      return `Account ${at + 1}`;
    },
  };
  const destinations = new ResolveDestinations({ organization, store: documents.store });
  const save = new SaveDocuments({
    source,
    store: documents.store,
    catalog: documents.catalog,
    organization,
    writer: documents.writer,
    destinations,
    clock,
  });
  const untidy = new UntidyDocuments({ store: documents.store, writer: documents.writer });
  const index = new IndexAttachments({ catalog: documents.catalog, source });
  indexAfterScan({ bus: deps.bus, index, workspaceId, logger: deps.adapters.logger });
  const procedures = {
    ...createDocumentProcedures({
      workspaceId,
      kinds: new ListDocumentKinds({ catalog: documents.catalog, destinations }),
      issuers: new ListDocumentIssuers({ catalog: documents.catalog }),
      preview: new ReadSavedDocument({ store: documents.store, writer: documents.writer }),
      save: new SaveUnsavedDocuments({ catalog: documents.catalog, destinations, save }),
      chooseFolder: documents.chooseFolder,
    }),
    ...createDocumentLibraryProcedures({
      workspaceId,
      files: new ListDocumentFiles({ catalog: documents.catalog, source }),
      duplicates: new ListDuplicates({ catalog: documents.catalog }),
      index,
      tidy: new TidyDocuments({
        store: documents.store,
        catalog: documents.catalog,
        writer: documents.writer,
        destinations,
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
