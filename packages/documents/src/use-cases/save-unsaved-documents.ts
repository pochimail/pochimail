import type { AsyncResult, CancelSignal } from "@pochimail/kernel/common";
import { type Cancelled, InvalidStateError, type StorageError } from "@pochimail/kernel/errors";
import type { AccountId, WorkspaceId } from "@pochimail/kernel/ids";
import { err, ok } from "@pochimail/kernel/result";
import type { DocumentKind } from "../model/document-kind.ts";
import { documentId } from "../model/saved-document.ts";
import type { AttachmentCatalog, CatalogFilter, FileCursor } from "../ports/attachment-catalog.ts";
import type { ResolveDestinations } from "./resolve-destinations.ts";
import type { SaveDocuments, SaveOutcome } from "./save-documents.ts";

/** The most documents saved in one go, each downloaded in turn: small enough to answer well within the caller's wait. */
export const SAVE_LIMIT = 50;

/** What to save: every unsaved document that matches. Nothing named means everything. */
export interface SaveSelection {
  readonly accountIds: readonly AccountId[];
  readonly kind?: DocumentKind | undefined;
  readonly domain?: string | undefined;
  readonly datePrefix?: string | undefined;
  /** The `next` of the previous go: documents tried then, saved or failed, are not tried again. */
  readonly after?: FileCursor | undefined;
}

export interface SaveBatch extends SaveOutcome {
  /** Where the next go starts; null when no document is left to try. */
  readonly next: FileCursor | null;
}

/** Another save is still running: two at once could write the same content twice. */
export class SaveInProgress extends InvalidStateError {
  constructor() {
    super("A save is already running");
  }
}

/** Saves the documents of a selection that are not saved yet, each into the folder of its kind, one save at a time. */
export class SaveUnsavedDocuments {
  private running = false;

  constructor(
    private readonly deps: {
      readonly catalog: Pick<AttachmentCatalog, "files">;
      readonly destinations: Pick<ResolveDestinations, "execute">;
      readonly save: Pick<SaveDocuments, "execute">;
    },
  ) {}

  async execute(
    ws: WorkspaceId,
    selection: SaveSelection,
    signal: CancelSignal,
  ): AsyncResult<SaveBatch, StorageError | Cancelled | InvalidStateError> {
    if (this.running) return err(new SaveInProgress());
    this.running = true;
    try {
      return await this.saveOneGo(ws, selection, signal);
    } finally {
      this.running = false;
    }
  }

  private async saveOneGo(
    ws: WorkspaceId,
    selection: SaveSelection,
    signal: CancelSignal,
  ): AsyncResult<SaveBatch, StorageError | Cancelled | InvalidStateError> {
    const filter: CatalogFilter = {
      accountIds: selection.accountIds,
      unsaved: true,
      ...(selection.kind === undefined ? {} : { documentKinds: [selection.kind] }),
      ...(selection.domain === undefined ? {} : { domain: selection.domain }),
      ...(selection.datePrefix === undefined ? {} : { datePrefix: selection.datePrefix }),
    };
    const found = await this.deps.catalog.files(ws, filter, {
      offset: 0,
      limit: SAVE_LIMIT + 1,
      ...(selection.after === undefined ? {} : { after: selection.after }),
    });
    if (!found.ok) return found;
    const files = found.value.slice(0, SAVE_LIMIT);
    const destinations = await this.deps.destinations.execute(ws);
    if (!destinations.ok) return destinations;
    if (files.some((file) => destinations.value.of[file.documentKind] === null))
      return err(new InvalidStateError("No folder chosen"));
    const outcome = await this.deps.save.execute(
      ws,
      files.map((file) => ({
        accountId: file.accountId,
        id: documentId(file.messageId, file.partId),
      })),
      signal,
    );
    if (!outcome.ok) return outcome;
    const last = files.at(-1);
    const next =
      found.value.length > SAVE_LIMIT && last !== undefined
        ? {
            receivedAt: last.receivedAt,
            accountId: last.accountId,
            messageId: last.messageId,
            partId: last.partId,
          }
        : null;
    return ok({ ...outcome.value, next });
  }
}
