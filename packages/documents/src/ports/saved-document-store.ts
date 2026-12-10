import type { AsyncResult } from "@pochimail/kernel/common";
import type { StorageError } from "@pochimail/kernel/errors";
import type { AccountId, MessageId, WorkspaceId } from "@pochimail/kernel/ids";
import type { SavedDocument } from "../model/saved-document.ts";

export interface SavedDocumentStore {
  /** The `documentId`s saved from these messages of the account. */
  savedFrom(
    ws: WorkspaceId,
    accountId: AccountId,
    messageIds: readonly MessageId[],
  ): AsyncResult<ReadonlySet<string>, StorageError>;
  /** One saved attachment, or null. */
  get(
    ws: WorkspaceId,
    key: { readonly accountId: AccountId; readonly messageId: string; readonly partId: string },
  ): AsyncResult<SavedDocument | null, StorageError>;
  /** Any saved document with this content, whichever message or account it came from. */
  findByHash(ws: WorkspaceId, sha256: string): AsyncResult<SavedDocument | null, StorageError>;
  /** Records one saved attachment; recording the same one again changes nothing. */
  add(document: SavedDocument): AsyncResult<void, StorageError>;
  /** The folder of the most recent save, or null before the first. */
  lastDestination(ws: WorkspaceId): AsyncResult<string | null, StorageError>;
}
