import type { AsyncResult } from "@pochimail/kernel/common";
import type { StorageError } from "@pochimail/kernel/errors";
import type { AccountId, MessageId, WorkspaceId } from "@pochimail/kernel/ids";
import type { SavedDocument } from "../model/saved-document.ts";

export interface SavedDocumentStore {
  savedFrom(
    ws: WorkspaceId,
    accountId: AccountId,
    messageIds: readonly MessageId[],
  ): AsyncResult<ReadonlySet<string>, StorageError>;
  get(
    ws: WorkspaceId,
    key: { readonly accountId: AccountId; readonly messageId: string; readonly partId: string },
  ): AsyncResult<SavedDocument | null, StorageError>;
  findByHash(ws: WorkspaceId, sha256: string): AsyncResult<SavedDocument | null, StorageError>;
  add(document: SavedDocument): AsyncResult<void, StorageError>;
  lastDestination(ws: WorkspaceId): AsyncResult<string | null, StorageError>;
}
