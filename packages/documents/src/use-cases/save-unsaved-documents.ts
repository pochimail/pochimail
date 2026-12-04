import type { AsyncResult, CancelSignal } from "@pochimail/kernel/common";
import { type Cancelled, InvalidStateError, type StorageError } from "@pochimail/kernel/errors";
import type { AccountId, WorkspaceId } from "@pochimail/kernel/ids";
import { err, ok } from "@pochimail/kernel/result";
import type { DocumentKind } from "../model/document-kind.ts";
import { documentId } from "../model/saved-document.ts";
import type { AttachmentCatalog, CatalogFilter } from "../ports/attachment-catalog.ts";
import type { ResolveDestinations } from "./resolve-destinations.ts";
import type { SaveDocuments, SaveOutcome } from "./save-documents.ts";

/** The most documents saved in one go: a bigger selection is saved by calling again. */
export const SAVE_LIMIT = 500;

/** What to save: every unsaved document that matches. Nothing named means everything. */
export interface SaveSelection {
  readonly accountIds: readonly AccountId[];
  readonly kind?: DocumentKind | undefined;
  readonly domain?: string | undefined;
  readonly datePrefix?: string | undefined;
}

export interface SaveBatch extends SaveOutcome {
  /** More unsaved documents match than one go saves. */
  readonly more: boolean;
}

/** Saves the documents of a selection that are not saved yet, each into the folder of its kind. */
export class SaveUnsavedDocuments {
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
    const filter: CatalogFilter = {
      accountIds: selection.accountIds,
      unsaved: true,
      ...(selection.kind === undefined ? {} : { documentKinds: [selection.kind] }),
      ...(selection.domain === undefined ? {} : { domain: selection.domain }),
      ...(selection.datePrefix === undefined ? {} : { datePrefix: selection.datePrefix }),
    };
    const found = await this.deps.catalog.files(ws, filter, { offset: 0, limit: SAVE_LIMIT + 1 });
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
    return ok({ ...outcome.value, more: found.value.length > SAVE_LIMIT });
  }
}
