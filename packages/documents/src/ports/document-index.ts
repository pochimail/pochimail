import type { AsyncResult } from "@pochimail/kernel/common";
import type { StorageError } from "@pochimail/kernel/errors";
import type { AccountId, MessageId, WorkspaceId } from "@pochimail/kernel/ids";

export interface DocumentCandidate {
  readonly accountId: AccountId;
  readonly messageId: MessageId;
}

/** The messages classified as carrying a document, newest first: the only ones worth asking the provider about. */
export interface DocumentIndex {
  candidates(
    ws: WorkspaceId,
    accountIds: readonly AccountId[],
    page: { readonly offset: number; readonly limit: number },
  ): AsyncResult<readonly DocumentCandidate[], StorageError>;
}
