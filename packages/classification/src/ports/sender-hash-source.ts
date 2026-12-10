import type { AsyncResult } from "@pochimail/kernel/common";
import type { NotFound, StorageError } from "@pochimail/kernel/errors";
import type { AccountId, MessageId, WorkspaceId } from "@pochimail/kernel/ids";

export interface SenderHashSource {
  senderOf(
    ws: WorkspaceId,
    id: MessageId,
  ): AsyncResult<
    { readonly accountId: AccountId; readonly senderHash: string },
    StorageError | NotFound
  >;
}
