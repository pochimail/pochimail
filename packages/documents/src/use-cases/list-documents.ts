import type { AsyncResult, CancelSignal } from "@pochimail/kernel/common";
import type { StorageError } from "@pochimail/kernel/errors";
import type { AccountId, MessageId, WorkspaceId } from "@pochimail/kernel/ids";
import { err, ok } from "@pochimail/kernel/result";
import { documentId } from "../model/saved-document.ts";
import { isRealDocument } from "../policies/real-document.ts";
import type { AttachmentSource, AttachmentSourceError } from "../ports/attachment-source.ts";
import type { DocumentIndex } from "../ports/document-index.ts";
import type { SavedDocumentStore } from "../ports/saved-document-store.ts";

export const DOCUMENT_PAGE_SIZE = 25;

export interface ListedDocument {
  readonly id: string;
  readonly accountId: AccountId;
  readonly name: string;
  readonly mimeType: string;
  readonly sizeBytes: number;
  readonly saved: boolean;
}

export interface DocumentPage {
  readonly items: readonly ListedDocument[];
  /** Where the next page starts, or null at the end. */
  readonly nextOffset: number | null;
}

/** One page of documents: the candidate messages, their attachments read live, the logos and pixels dropped. */
export class ListDocuments {
  constructor(
    private readonly deps: {
      readonly index: DocumentIndex;
      readonly source: AttachmentSource;
      readonly store: SavedDocumentStore;
    },
  ) {}

  async execute(
    ws: WorkspaceId,
    request: { readonly accountIds: readonly AccountId[]; readonly offset: number },
    signal: CancelSignal,
  ): AsyncResult<DocumentPage, StorageError | AttachmentSourceError> {
    const page = { offset: request.offset, limit: DOCUMENT_PAGE_SIZE };
    const candidates = await this.deps.index.candidates(ws, request.accountIds, page);
    if (!candidates.ok) return candidates;
    const items: ListedDocument[] = [];
    for (const accountId of request.accountIds) {
      const messageIds = candidates.value
        .filter((c) => c.accountId === accountId)
        .map((c) => c.messageId);
      if (messageIds.length === 0) continue;
      const listed = await this.accountDocuments(ws, accountId, messageIds, signal);
      if (!listed.ok) return listed;
      items.push(...listed.value);
    }
    const nextOffset =
      candidates.value.length < DOCUMENT_PAGE_SIZE ? null : page.offset + page.limit;
    return ok({ items, nextOffset });
  }

  private async accountDocuments(
    ws: WorkspaceId,
    accountId: AccountId,
    messageIds: readonly MessageId[],
    signal: CancelSignal,
  ): AsyncResult<readonly ListedDocument[], StorageError | AttachmentSourceError> {
    const attachments = await this.deps.source.list(accountId, messageIds, signal);
    if (!attachments.ok) return err(attachments.error);
    const saved = await this.deps.store.savedFrom(ws, accountId, messageIds);
    if (!saved.ok) return saved;
    return ok(
      attachments.value.filter(isRealDocument).map((a) => {
        const id = documentId(a.messageId, a.partId);
        return {
          id,
          accountId,
          name: a.name,
          mimeType: a.mimeType,
          sizeBytes: a.sizeBytes,
          saved: saved.value.has(id),
        };
      }),
    );
  }
}
