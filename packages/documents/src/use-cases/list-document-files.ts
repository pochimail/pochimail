import type { AsyncResult } from "@pochimail/kernel/common";
import type { StorageError } from "@pochimail/kernel/errors";
import type { AccountId, WorkspaceId } from "@pochimail/kernel/ids";
import { ok } from "@pochimail/kernel/result";
import type { CatalogFile } from "../model/attachment-record.ts";
import type { DocumentKind } from "../model/document-kind.ts";
import { documentId } from "../model/saved-document.ts";
import type { AttachmentCatalog } from "../ports/attachment-catalog.ts";

export const FILE_PAGE_SIZE = 50;

export interface DocumentFile {
  readonly id: string;
  readonly accountId: AccountId;
  readonly domain: string | null;
  readonly kind: DocumentKind;
  readonly receivedAt: string;
  readonly saved: boolean;
}

interface DocumentFilePage {
  readonly files: readonly DocumentFile[];
  readonly nextOffset: number | null;
}

interface FileQuery {
  readonly accountIds: readonly AccountId[];
  readonly kind?: DocumentKind;
  /** Only files from this company. */
  readonly domain?: string;
  readonly offset: number;
  /** Fewer than a full page, for a list shown beside other things. */
  readonly limit?: number;
}

export class ListDocumentFiles {
  constructor(private readonly deps: { readonly catalog: Pick<AttachmentCatalog, "files"> }) {}

  async execute(ws: WorkspaceId, query: FileQuery): AsyncResult<DocumentFilePage, StorageError> {
    const limit = query.limit ?? FILE_PAGE_SIZE;
    const stored = await this.deps.catalog.files(
      ws,
      {
        accountIds: query.accountIds,
        ...(query.kind === undefined ? {} : { documentKinds: [query.kind] }),
        ...(query.domain === undefined ? {} : { domain: query.domain }),
      },
      { offset: query.offset, limit },
    );
    if (!stored.ok) return stored;
    return ok({
      files: stored.value.map(rowOf),
      nextOffset: stored.value.length < limit ? null : query.offset + stored.value.length,
    });
  }
}

const rowOf = (file: CatalogFile): DocumentFile => ({
  id: documentId(file.messageId, file.partId),
  accountId: file.accountId,
  domain: file.domain,
  kind: file.documentKind,
  receivedAt: file.receivedAt,
  saved: file.saved,
});
