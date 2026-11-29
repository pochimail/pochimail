import type { AsyncResult } from "@pochimail/kernel/common";
import type { StorageError } from "@pochimail/kernel/errors";
import type { AccountId, WorkspaceId } from "@pochimail/kernel/ids";
import { ok } from "@pochimail/kernel/result";
import type { DocumentIndex, DocumentSender } from "../ports/document-index.ts";

export const DOCUMENT_PAGE_SIZE = 50;

export interface DocumentPage {
  readonly senders: readonly DocumentSender[];
  /** Where the next page starts, or null at the end. */
  readonly nextOffset: number | null;
}

/** One page of the senders whose mail carries documents: read from the store alone, never from the provider. */
export class ListDocuments {
  constructor(private readonly deps: { readonly index: DocumentIndex }) {}

  async execute(
    ws: WorkspaceId,
    request: { readonly accountIds: readonly AccountId[]; readonly offset: number },
  ): AsyncResult<DocumentPage, StorageError> {
    const limit = DOCUMENT_PAGE_SIZE;
    const found = await this.deps.index.senders(ws, request.accountIds, {
      offset: request.offset,
      limit,
    });
    if (!found.ok) return found;
    return ok({
      senders: found.value,
      nextOffset: found.value.length < limit ? null : request.offset + limit,
    });
  }
}
