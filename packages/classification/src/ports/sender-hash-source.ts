import type { AsyncResult } from "@pochimail/kernel/common";
import type { NotFound, StorageError } from "@pochimail/kernel/errors";
import type { AccountId, MessageId, WorkspaceId } from "@pochimail/kernel/ids";

/** Whose mail a stored message is, as the account and the keyed sender hash stored with it (ADR 0014). */
export interface SenderHashSource {
  /** An empty hash means the sender is unknown, so no rule can be keyed on it. */
  senderOf(
    ws: WorkspaceId,
    id: MessageId,
  ): AsyncResult<
    { readonly accountId: AccountId; readonly senderHash: string },
    StorageError | NotFound
  >;
}
