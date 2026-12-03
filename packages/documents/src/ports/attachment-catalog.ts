import type { AsyncResult } from "@pochimail/kernel/common";
import type { StorageError } from "@pochimail/kernel/errors";
import type { AccountId, MessageId, WorkspaceId } from "@pochimail/kernel/ids";
import type { AttachmentRecord, CatalogFile } from "../model/attachment-record.ts";
import type { BaseKind } from "../model/document-kind.ts";

export interface CatalogFilter {
  readonly accountIds: readonly AccountId[];
  readonly kinds?: readonly BaseKind[];
  /** The sender's registrable domain. */
  readonly domain?: string;
  /** `2026` or `2026-03`: the messages received then. */
  readonly datePrefix?: string;
}

export const GROUPINGS = ["kind", "sender", "date-year", "date-month"] as const;
export type Grouping = (typeof GROUPINGS)[number];

export interface CatalogGroup {
  /** The kind, the domain (empty when unknown) or the year / month. */
  readonly key: string;
  readonly count: number;
  readonly sizeBytes: number;
  readonly latestAt: string;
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
  files(
    ws: WorkspaceId,
    filter: CatalogFilter,
    page: { readonly offset: number; readonly limit: number },
  ): AsyncResult<readonly CatalogFile[], StorageError>;
  groups(
    ws: WorkspaceId,
    by: Grouping,
    filter: CatalogFilter,
    page: { readonly offset: number; readonly limit: number },
  ): AsyncResult<readonly CatalogGroup[], StorageError>;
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
