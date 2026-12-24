import { type DocumentFolders, withFolder } from "@pochimail/documents/model/folders";
import { DEFAULT_DOCUMENT_LAYOUT } from "@pochimail/documents/model/layout";
import type { AttachmentCatalog, FileCursor } from "@pochimail/documents/ports/attachment-catalog";
import type { AttachmentSource } from "@pochimail/documents/ports/attachment-source";
import type { FolderWriter } from "@pochimail/documents/ports/folder-writer";
import type { SavedDocumentStore } from "@pochimail/documents/ports/saved-document-store";
import { HideSmallPictures } from "@pochimail/documents/use-cases/hide-small-pictures";
import { IndexAttachments } from "@pochimail/documents/use-cases/index-attachments";
import { ListDocumentFiles } from "@pochimail/documents/use-cases/list-document-files";
import { ListDocumentIssuers } from "@pochimail/documents/use-cases/list-document-issuers";
import { ListDocumentKinds } from "@pochimail/documents/use-cases/list-document-kinds";
import { ListDuplicates } from "@pochimail/documents/use-cases/list-duplicates";
import { ListOtherTypes } from "@pochimail/documents/use-cases/list-other-types";
import { ReadSavedDocument } from "@pochimail/documents/use-cases/read-saved-document";
import { ResolveDestinations } from "@pochimail/documents/use-cases/resolve-destinations";
import { SaveDocuments } from "@pochimail/documents/use-cases/save-documents";
import {
  SaveInProgress,
  SaveUnsavedDocuments,
} from "@pochimail/documents/use-cases/save-unsaved-documents";
import { ShowHiddenPictures } from "@pochimail/documents/use-cases/show-hidden-pictures";
import type { Clock } from "@pochimail/kernel/clock";
import type { InvalidIdError } from "@pochimail/kernel/errors";
import { AccountId, MessageId, type WorkspaceId } from "@pochimail/kernel/ids";
import { ok, type Result } from "@pochimail/kernel/result";
import type { Logger } from "@pochimail/logger/logger";
import type { EventBus } from "@pochimail/pipeline/event-bus";
import type { DomainEvent } from "@pochimail/workflows/events";
import type { WorkflowUnitOfWork } from "@pochimail/workflows/ports/unit-of-work";
import type { Handlers } from "#shared/ipc/server.ts";
import type { AppSettings } from "#shared/settings.ts";
import type { ManageSettings } from "#worker/common/manage-settings.ts";
import { accountIdsOf } from "./account-ids.ts";
import { createDocumentLibraryProcedures } from "./document-library-procedures.ts";
import { indexAfterScan } from "./index-after-scan.ts";

export interface DocumentAdapters {
  readonly store: SavedDocumentStore;
  readonly catalog: AttachmentCatalog;
  readonly attachments: AttachmentSource;
  readonly writer: FolderWriter;
  readonly chooseFolder: () => Promise<string | null>;
}

interface DocumentProcedureDeps {
  readonly workspaceId: WorkspaceId;
  readonly kinds: ListDocumentKinds;
  readonly issuers: ListDocumentIssuers;
  readonly preview: ReadSavedDocument;
  readonly save: SaveUnsavedDocuments;
  readonly chooseFolder: () => Promise<string | null>;
  readonly keepFolders: (change: (current: DocumentFolders) => DocumentFolders) => Promise<void>;
}

const cursorOf = (raw: {
  receivedAt: string;
  accountId: string;
  messageId: string;
  partId: string;
}): Result<FileCursor, InvalidIdError> => {
  const owner = AccountId(raw.accountId);
  if (!owner.ok) return owner;
  const message = MessageId(raw.messageId);
  if (!message.ok) return message;
  return ok({ ...raw, accountId: owner.value, messageId: message.value });
};

type LibraryProcedures = ReturnType<typeof createDocumentLibraryProcedures>;
type Procedures = Pick<
  Handlers["procedures"],
  | "documents.kinds"
  | "documents.issuers"
  | "documents.preview"
  | "documents.chooseFolder"
  | "documents.save"
>;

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
      return { status: "ok" as const, base64: Buffer.from(read.value).toString("base64") };
    },
    "documents.chooseFolder": async ({ kind }) => {
      const folder = await deps.chooseFolder();
      if (folder !== null) await deps.keepFolders((current) => withFolder(current, kind, folder));
    },
    "documents.save": async ({ accountIds, kind, domain, datePrefix, after }) => {
      const start = after === undefined ? ok(undefined) : cursorOf(after);
      if (!start.ok) return { status: "failed" as const };
      const outcome = await deps.save.execute(
        workspaceId,
        { accountIds: accountIdsOf(accountIds), kind, domain, datePrefix, after: start.value },
        live(),
      );
      if (outcome.ok) return { status: "done" as const, ...outcome.value };
      if (outcome.error instanceof SaveInProgress) return { status: "busy" as const };
      return outcome.error.code === "domain.invalid_state"
        ? { status: "no-folder" as const }
        : { status: "failed" as const };
    },
  };
};

export const composeDocumentProcedures = (deps: {
  readonly adapters: {
    readonly documents?: DocumentAdapters | undefined;
    readonly logger: Logger;
  };
  readonly settings: Pick<ManageSettings, "get" | "update">;
  readonly workspaceId: WorkspaceId;
  readonly clock: Clock;
  readonly uow: WorkflowUnitOfWork;
  readonly bus: Pick<EventBus<DomainEvent>, "subscribe">;
}): (Procedures & LibraryProcedures) | undefined => {
  const { workspaceId, clock, uow } = deps;
  const documents = deps.adapters.documents;
  if (documents === undefined) return undefined;
  const source = documents.attachments;
  const setting = async (): Promise<AppSettings> => {
    const current = await deps.settings.get(workspaceId);
    if (!current.ok) throw current.error;
    return current.value;
  };
  const organization = {
    layout: async () => (await setting()).documentLayout ?? DEFAULT_DOCUMENT_LAYOUT,
    folders: async () => (await setting()).documentFolders,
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
  const index = new IndexAttachments({ catalog: documents.catalog, source });
  indexAfterScan({ bus: deps.bus, index, workspaceId, logger: deps.adapters.logger });
  return {
    ...createDocumentProcedures({
      workspaceId,
      kinds: new ListDocumentKinds({
        catalog: documents.catalog,
        destinations,
        writer: documents.writer,
      }),
      issuers: new ListDocumentIssuers({ catalog: documents.catalog }),
      preview: new ReadSavedDocument({ store: documents.store, writer: documents.writer }),
      save: new SaveUnsavedDocuments({ catalog: documents.catalog, destinations, save }),
      chooseFolder: documents.chooseFolder,
      keepFolders: async (change) => {
        const changed = await deps.settings.update(workspaceId, {
          documentFolders: change((await setting()).documentFolders),
        });
        if (!changed.ok) throw changed.error;
      },
    }),
    ...createDocumentLibraryProcedures({
      workspaceId,
      files: new ListDocumentFiles({ catalog: documents.catalog, source }),
      store: documents.store,
      duplicates: new ListDuplicates({ catalog: documents.catalog }),
      index,
      otherTypes: new ListOtherTypes({ catalog: documents.catalog }),
      hide: new HideSmallPictures({ catalog: documents.catalog, clock }),
      show: new ShowHiddenPictures({ catalog: documents.catalog }),
    }),
  };
};
