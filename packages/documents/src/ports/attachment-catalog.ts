import type { AsyncResult } from "@pochimail/kernel/common";
import type { StorageError } from "@pochimail/kernel/errors";
import type { AccountId, MessageId, WorkspaceId } from "@pochimail/kernel/ids";
import type { AttachmentRecord, CatalogFile } from "../model/attachment-record.ts";
import type { DocumentKind } from "../model/document-kind.ts";

export interface CatalogFilter {
  readonly accountIds: readonly AccountId[];
  readonly documentKinds?: readonly DocumentKind[];
  /** The sender's registrable domain; empty for senders whose domain is not known yet. */
  readonly domain?: string;
  /** `2026` or `2026-03`: the messages received then. */
  readonly datePrefix?: string;
  /** Only the documents that have not been saved. */
  readonly unsaved?: boolean;
}

/** A file in the catalog's order (newest first, then account, message and part): a page can start after it. */
export interface FileCursor {
  readonly receivedAt: string;
  readonly accountId: AccountId;
  readonly messageId: MessageId;
  readonly partId: string;
}

export interface CatalogKind {
  readonly kind: DocumentKind;
  readonly count: number;
  readonly saved: number;
}

export interface CatalogYear {
  readonly year: string;
  readonly count: number;
}

export interface CatalogMonth {
  readonly count: number;
  readonly saved: number;
}

/** One sender domain's documents of a kind in a year: what a stack of one issuer is drawn from. */
export interface CatalogIssuer {
  /** The sender's registrable domain; empty when it is not known yet. */
  readonly domain: string;
  readonly count: number;
  readonly saved: number;
  /** The size of these documents together, in bytes. */
  readonly bytes: number;
  /** January to December. */
  readonly months: readonly CatalogMonth[];
  /** The newest message with such a document: the one a display name is read from. */
  readonly newest: { readonly accountId: AccountId; readonly messageId: MessageId };
  /** The newest document saved on this device that can be shown again, as a `documentId`. */
  readonly preview: { readonly accountId: AccountId; readonly id: string } | null;
}

export interface DuplicateGroup {
  readonly sha256: string;
  readonly count: number;
  readonly sizeBytes: number;
}

export interface MessageFacts {
  readonly domain: string | null;
  readonly receivedAt: string;
  /** The MIME type stored for this attachment, when it is known. */
  readonly mimeType: string | null;
}

/** The attachments of the mail found so far, by their metadata only (ADR 0014 addendum). */
export interface AttachmentCatalog {
  /** Stores these attachments and marks their messages as read; a stored hash is kept. A message may have none. */
  record(
    ws: WorkspaceId,
    accountId: AccountId,
    messageIds: readonly MessageId[],
    records: readonly AttachmentRecord[],
  ): AsyncResult<void, StorageError>;
  /** Messages with a document whose attachments have not been read yet, newest first, at most `limit`. */
  unread(
    ws: WorkspaceId,
    accountId: AccountId,
    limit: number,
  ): AsyncResult<readonly MessageId[], StorageError>;
  setHash(
    ws: WorkspaceId,
    accountId: AccountId,
    messageId: string,
    partId: string,
    sha256: string,
  ): AsyncResult<void, StorageError>;
  /** Newest first, then by account, message and part; `after` starts the page after that file. */
  files(
    ws: WorkspaceId,
    filter: CatalogFilter,
    page: { readonly offset: number; readonly limit: number; readonly after?: FileCursor },
  ): AsyncResult<readonly CatalogFile[], StorageError>;
  /** Documents and how many are saved, per kind. A kind without documents is left out; documents not yet told apart are not counted. */
  kinds(
    ws: WorkspaceId,
    accountIds: readonly AccountId[],
  ): AsyncResult<readonly CatalogKind[], StorageError>;
  /** The years with documents of this kind, newest first. */
  years(
    ws: WorkspaceId,
    accountIds: readonly AccountId[],
    kind: DocumentKind,
  ): AsyncResult<readonly CatalogYear[], StorageError>;
  /** The sender domains with documents of this kind in this year, newest first. */
  issuers(
    ws: WorkspaceId,
    query: {
      readonly accountIds: readonly AccountId[];
      readonly kind: DocumentKind;
      readonly year: string;
    },
    page: { readonly offset: number; readonly limit: number },
  ): AsyncResult<readonly CatalogIssuer[], StorageError>;
  /** Messages with a document whose attachments have not been read yet. */
  unreadCount(ws: WorkspaceId, accountIds: readonly AccountId[]): AsyncResult<number, StorageError>;
  /** Contents that exist more than once, the biggest total first. */
  duplicates(
    ws: WorkspaceId,
    accountIds: readonly AccountId[],
    page: { readonly offset: number; readonly limit: number },
  ): AsyncResult<readonly DuplicateGroup[], StorageError>;
  factsOf(
    ws: WorkspaceId,
    accountId: AccountId,
    messageId: string,
    partId: string,
  ): AsyncResult<MessageFacts | null, StorageError>;
}
