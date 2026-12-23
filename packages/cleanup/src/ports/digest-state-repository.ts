import type { AsyncResult } from "@pochimail/kernel/common";
import type { StorageError } from "@pochimail/kernel/errors";
import type { AccountId, WorkspaceId } from "@pochimail/kernel/ids";

export interface DigestStateReader {
  get(ws: WorkspaceId, accountId: AccountId): AsyncResult<string | null, StorageError>;
  getSequence(ws: WorkspaceId, accountId: AccountId): AsyncResult<number, StorageError>;
}
export interface DigestStateWriter {
  set(
    ws: WorkspaceId,
    accountId: AccountId,
    lastDigestAt: string,
    lastSequence?: number,
  ): AsyncResult<void, StorageError>;
}
export type DigestStateRepository = DigestStateReader & DigestStateWriter;
