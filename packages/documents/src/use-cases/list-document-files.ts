import type { AsyncResult, CancelSignal } from "@pochimail/kernel/common";
import { Cancelled, type StorageError } from "@pochimail/kernel/errors";
import type { AccountId, WorkspaceId } from "@pochimail/kernel/ids";
import { err, ok } from "@pochimail/kernel/result";
import type { CatalogFile } from "../model/attachment-record.ts";
import { BASE_KINDS, type DocumentKind } from "../model/document-kind.ts";
import { documentId } from "../model/saved-document.ts";
import { canBeInvoice, kindOf } from "../policies/document-kind.ts";
import { groupBy } from "../policies/group-by.ts";
import { versionKey } from "../policies/version-key.ts";
import type { AttachmentCatalog, CatalogFilter } from "../ports/attachment-catalog.ts";
import type { AttachmentSource } from "../ports/attachment-source.ts";

export const FILE_PAGE_SIZE = 50;
/** Stored rows read per request to fill one page of a kind that needs live names to tell, at most. */
const MAX_SCANNED = 100;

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
  /** Files stacked into this row: itself and its older versions, newest first. */
  readonly versions: readonly string[];
  /** Other stored files with the same content. */
  readonly duplicates: number;
}

export interface DocumentFilePage {
  readonly files: readonly DocumentFile[];
  /** Where the next page starts in the store, or null at the end. */
  readonly nextOffset: number | null;
}

export interface FileQuery {
  readonly filter: Omit<CatalogFilter, "kinds">;
  /** One kind to show; none shows every kind. */
  readonly kind?: DocumentKind;
  readonly offset: number;
}

/**
 * Stored attachments with their live names: the kind (invoice or receipt is told by name keywords), versions of one
 * document stacked into one row (same sender domain and the same name once dates, numbers and "v2" are taken out),
 * and duplicates (same SHA-256). Names are read from the provider for the page and kept in memory only.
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
    // An invoice is a PDF or an image; a PDF or an image not told apart by its name is not one.
    const kinds = BASE_KINDS.filter(
      (k) =>
        query.kind === undefined ||
        k === query.kind ||
        (query.kind === "invoice" && canBeInvoice(k)),
    );
    const shown: DocumentFile[] = [];
    let offset = query.offset;
    while (offset - query.offset < MAX_SCANNED) {
      if (signal.aborted) return err(new Cancelled());
      const stored = await this.deps.catalog.files(
        ws,
        { ...query.filter, kinds },
        { offset, limit: FILE_PAGE_SIZE },
      );
      if (!stored.ok) return stored;
      const names = await this.names(stored.value, signal);
      if (!names.ok) return names;
      offset += stored.value.length;
      shown.push(...rowsOf(stored.value, names.value, query.kind));
      if (stored.value.length < FILE_PAGE_SIZE)
        return ok({ files: stack(shown), nextOffset: null });
      if (shown.length >= FILE_PAGE_SIZE) break;
    }
    return ok({ files: stack(shown), nextOffset: offset });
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

const rowOf = (file: CatalogFile, kind: DocumentKind, name: string | null): DocumentFile => {
  const id = documentId(file.messageId, file.partId);
  return {
    id,
    accountId: file.accountId,
    kind,
    domain: file.domain,
    receivedAt: file.receivedAt,
    sizeBytes: file.sizeBytes,
    mimeType: file.mimeType,
    extension: file.extension,
    name,
    versions: [id],
    duplicates: file.copies - 1,
  };
};

/** Files of one sender with the same normalized name become one row, the newest on top. */
function stack(files: readonly DocumentFile[]): DocumentFile[] {
  const heads = new Map<string, number>();
  const out: DocumentFile[] = [];
  for (const file of files) {
    // Without a sender domain there is no proof two files are versions of one document.
    const key =
      file.name === null || file.domain === null
        ? null
        : `${file.domain}\0${file.extension}\0${versionKey(file.name)}`;
    const at = key === null ? undefined : heads.get(key);
    const head = at === undefined ? undefined : out[at];
    if (key === null || at === undefined || head === undefined) {
      if (key !== null) heads.set(key, out.length);
      out.push(file);
    } else out[at] = { ...head, versions: [...head.versions, ...file.versions] };
  }
  return out;
}

/** The stored files as rows, kept when no kind is asked for or the live name makes it that kind. */
function rowsOf(
  files: readonly CatalogFile[],
  names: ReadonlyMap<string, string>,
  only: DocumentKind | undefined,
): DocumentFile[] {
  return files.flatMap((file) => {
    const name = names.get(documentId(file.messageId, file.partId)) ?? null;
    const kind = kindOf(file.kind, name);
    return only === undefined || kind === only ? [rowOf(file, kind, name)] : [];
  });
}
