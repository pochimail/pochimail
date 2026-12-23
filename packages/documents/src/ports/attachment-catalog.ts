import type { AsyncResult } from "@pochimail/kernel/common";
import type { StorageError } from "@pochimail/kernel/errors";
import type { AccountId, MessageId, WorkspaceId } from "@pochimail/kernel/ids";
import type { AttachmentRecord, CatalogFile } from "../model/attachment-record.ts";
import { BASE_KINDS, type DocumentKind } from "../model/document-kind.ts";

/** Every read leaves hidden attachments out: they are not counted, listed or saved. */
export interface CatalogFilter {
  readonly accountIds: readonly AccountId[];
  readonly documentKinds?: readonly DocumentKind[];
  readonly domain?: string;
  readonly datePrefix?: string;
  readonly unsaved?: boolean;
}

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

export interface CatalogIssuer {
  readonly domain: string;
  readonly count: number;
  readonly saved: number;
  readonly bytes: number;
  readonly months: readonly CatalogMonth[];
  readonly newest: { readonly accountId: AccountId; readonly messageId: MessageId };
  readonly preview: { readonly accountId: AccountId; readonly id: string } | null;
}

export interface DuplicateGroup {
  readonly sha256: string;
  readonly count: number;
  readonly sizeBytes: number;
}

/** What a document of kind Other is as a file: small pictures apart from the other images. */
export const OTHER_TYPES = ["small-picture", ...BASE_KINDS] as const;
export type OtherType = (typeof OTHER_TYPES)[number];

export interface OtherTypes {
  /** Shown documents of kind Other, per type; a type without any is 0. */
  readonly counts: Readonly<Record<OtherType, number>>;
  /** Attachments hidden in these accounts, by any hide. */
  readonly hidden: number;
  /** The newest hide, the one Show them again undoes: when it was, and how many it still hides. */
  readonly lastHide: { readonly at: string; readonly count: number } | null;
}

export interface MessageFacts {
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
  ): AsyncResult<readonly CatalogKind[], StorageError>;
  years(
    ws: WorkspaceId,
    accountIds: readonly AccountId[],
    kind: DocumentKind,
  ): AsyncResult<readonly CatalogYear[], StorageError>;
  issuers(
    ws: WorkspaceId,
    query: {
      readonly accountIds: readonly AccountId[];
      readonly kind: DocumentKind;
      readonly year: string;
    },
    page: { readonly offset: number; readonly limit: number },
  ): AsyncResult<readonly CatalogIssuer[], StorageError>;
  unreadCount(ws: WorkspaceId, accountIds: readonly AccountId[]): AsyncResult<number, StorageError>;
  duplicates(
    ws: WorkspaceId,
    accountIds: readonly AccountId[],
    page: { readonly offset: number; readonly limit: number },
  ): AsyncResult<readonly DuplicateGroup[], StorageError>;
  /** Counts Other by type; `smallBelow` is the size under which a picture counts as small. Hidden ones are not counted. */
  otherTypes(
    ws: WorkspaceId,
    accountIds: readonly AccountId[],
    smallBelow: number,
  ): AsyncResult<OtherTypes, StorageError>;
  /** Hides the shown small pictures of kind Other, marked with `at`; answers how many. Nothing else changes. */
  hideSmallPictures(
    ws: WorkspaceId,
    accountIds: readonly AccountId[],
    smallBelow: number,
    at: string,
  ): AsyncResult<number, StorageError>;
  /** Shows again exactly the attachments the hide made at `at` hid; answers how many. */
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
