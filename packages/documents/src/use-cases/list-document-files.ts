import type { AsyncResult, CancelSignal } from "@pochimail/kernel/common";
import { Cancelled, type StorageError } from "@pochimail/kernel/errors";
import type { AccountId, WorkspaceId } from "@pochimail/kernel/ids";
import { err, ok } from "@pochimail/kernel/result";
import type { CatalogFile } from "../model/attachment-record.ts";
import type { DocumentKind } from "../model/document-kind.ts";
import { documentId } from "../model/saved-document.ts";
import { groupBy } from "../policies/group-by.ts";
import type { AttachmentCatalog, CatalogFilter } from "../ports/attachment-catalog.ts";
import type { AttachmentSource } from "../ports/attachment-source.ts";

export const FILE_PAGE_SIZE = 50;

export interface DocumentFile {
  /** The `documentId` that saving takes. */
  readonly id: string;
  readonly accountId: AccountId;
  readonly kind: DocumentKind;
  readonly domain: string | null;
  readonly receivedAt: string;
  readonly sizeBytes: number;
  readonly mimeType: string;
  readonly extension: string;
  /** The provider's name, read live and never stored; null without a connection. */
  readonly name: string | null;
  /** Other stored files with the same content. */
  readonly duplicates: number;
}

export interface DocumentFilePage {
  readonly files: readonly DocumentFile[];
  /** Where the next page starts in the store, or null at the end. */
  readonly nextOffset: number | null;
}

export interface FileQuery {
  readonly filter: Omit<CatalogFilter, "documentKinds">;
  /** One kind to show; none shows every kind. */
  readonly kind?: DocumentKind;
  readonly offset: number;
}

/**
 * Stored attachments with their live names, one row each, and how many other files have the same content (same
 * SHA-256). The kind is the stored one; names are read from the provider for the page and kept in memory only.
 */
export class ListDocumentFiles {
  constructor(
    private readonly deps: {
      readonly catalog: Pick<AttachmentCatalog, "files">;
      readonly source: AttachmentSource;
    },
  ) {}

  async execute(
    ws: WorkspaceId,
    query: FileQuery,
    signal: CancelSignal,
  ): AsyncResult<DocumentFilePage, StorageError | Cancelled> {
    const stored = await this.deps.catalog.files(
      ws,
      { ...query.filter, ...(query.kind === undefined ? {} : { documentKinds: [query.kind] }) },
      { offset: query.offset, limit: FILE_PAGE_SIZE },
    );
    if (!stored.ok) return stored;
    const names = await this.names(stored.value, signal);
    if (!names.ok) return names;
    return ok({
      files: stored.value.map((file) => rowOf(file, names.value)),
      nextOffset: stored.value.length < FILE_PAGE_SIZE ? null : query.offset + stored.value.length,
    });
  }

  private async names(
    files: readonly CatalogFile[],
    signal: CancelSignal,
  ): AsyncResult<ReadonlyMap<string, string>, Cancelled> {
    const names = new Map<string, string>();
    const byAccount = groupBy(files, (f) => f.accountId);
    for (const [accountId, own] of byAccount) {
      const listed = await this.deps.source.list(
        accountId,
        [...new Set(own.map((f) => f.messageId))],
        signal,
      );
      if (listed.ok)
        for (const info of listed.value)
          names.set(documentId(info.messageId, info.partId), info.name);
      else if (listed.error instanceof Cancelled) return err(listed.error);
    }
    return ok(names);
  }
}

const rowOf = (file: CatalogFile, names: ReadonlyMap<string, string>): DocumentFile => {
  const id = documentId(file.messageId, file.partId);
  return {
    id,
    accountId: file.accountId,
    kind: file.documentKind,
    domain: file.domain,
    receivedAt: file.receivedAt,
    sizeBytes: file.sizeBytes,
    mimeType: file.mimeType,
    extension: file.extension,
    name: names.get(id) ?? null,
    duplicates: file.copies - 1,
  };
};
