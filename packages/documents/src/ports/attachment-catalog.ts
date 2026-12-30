import type { AsyncResult } from "@pochimail/kernel/common";
import type { StorageError } from "@pochimail/kernel/errors";
import type { AccountId, MessageId, WorkspaceId } from "@pochimail/kernel/ids";
import type { AttachmentRecord, CatalogFile } from "../model/attachment-record.ts";
import { BASE_KINDS, type DocumentKind } from "../model/document-kind.ts";

/** Every read leaves hidden attachments out: they are not counted, listed or saved. */
export interface CatalogFilter {
  readonly accountIds: readonly AccountId[];
  readonly documentKinds?: readonly DocumentKind[];
  readonly fileId?: string;
  readonly unsaved?: boolean;
  /** The sending company. */
  readonly domain?: string;
}

export interface FileCursor {
  readonly receivedAt: string;
  readonly accountId: AccountId;
  readonly messageId: MessageId;
  readonly partId: string;
}

interface CatalogKind {
  readonly kind: DocumentKind;
  readonly count: number;
  readonly saved: number;
}

export interface DuplicateGroup {
  readonly sha256: string;
  readonly count: number;
  readonly sizeBytes: number;
}

export const OTHER_TYPES = ["small-picture", ...BASE_KINDS] as const;
export type OtherType = (typeof OTHER_TYPES)[number];

export interface OtherTypes {
  readonly counts: Readonly<Record<OtherType, number>>;
  readonly hidden: number;
  readonly lastHide: { readonly at: string; readonly count: number } | null;
}

interface MessageFacts {
  readonly domain: string | null;
  readonly receivedAt: string;
  readonly mimeType: string | null;
}

export interface AttachmentCatalog {
  record(
    ws: WorkspaceId,
    accountId: AccountId,
    messageIds: readonly MessageId[],
    records: readonly AttachmentRecord[],
  ): AsyncResult<void, StorageError>;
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
    page: { readonly offset: number; readonly limit: number; readonly after?: FileCursor },
  ): AsyncResult<readonly CatalogFile[], StorageError>;
  kinds(
    ws: WorkspaceId,
    accountIds: readonly AccountId[],
    domain?: string,
  ): AsyncResult<readonly CatalogKind[], StorageError>;
  unreadCount(ws: WorkspaceId, accountIds: readonly AccountId[]): AsyncResult<number, StorageError>;
  duplicates(
    ws: WorkspaceId,
    accountIds: readonly AccountId[],
    page: { readonly offset: number; readonly limit: number },
  ): AsyncResult<readonly DuplicateGroup[], StorageError>;
  otherTypes(
    ws: WorkspaceId,
    accountIds: readonly AccountId[],
    smallBelow: number,
  ): AsyncResult<OtherTypes, StorageError>;
  hideSmallPictures(
    ws: WorkspaceId,
    accountIds: readonly AccountId[],
    smallBelow: number,
    at: string,
  ): AsyncResult<number, StorageError>;
  showHidden(
    ws: WorkspaceId,
    accountIds: readonly AccountId[],
    at: string,
  ): AsyncResult<number, StorageError>;
  factsOf(
    ws: WorkspaceId,
    accountId: AccountId,
    messageId: string,
    partId: string,
  ): AsyncResult<MessageFacts | null, StorageError>;
}
