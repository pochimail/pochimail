import type { AsyncResult } from "@pochimail/kernel/common";
import type { StorageError } from "@pochimail/kernel/errors";
import type { AccountId, MessageId, WorkspaceId } from "@pochimail/kernel/ids";

/** One sender whose mail carries documents, aggregated by the store: counts and dates only (ADR 0014). */
export interface DocumentSender {
  readonly accountId: AccountId;
  /** The keyed sender digest, never the address; empty for mail stored before senders were hashed. */
  readonly senderHash: string;
  /** The sender's newest message with a document: the one id a screen reads the sender's display name from. */
  readonly latestMessageId: MessageId;
  /** Messages of the sender that carry a document. */
  readonly count: number;
  readonly lastReceivedAt: string;
  /** Every one of those messages has had its documents saved. */
  readonly saved: boolean;
}

/** The senders of messages classified as carrying a document, newest first: the only mail worth asking the provider about. */
export interface DocumentIndex {
  senders(
    ws: WorkspaceId,
    accountIds: readonly AccountId[],
    page: { readonly offset: number; readonly limit: number },
  ): AsyncResult<readonly DocumentSender[], StorageError>;
  /** The sender's messages that carry a document, newest first, at most `limit`. */
  messageIdsOfSender(
    ws: WorkspaceId,
    accountId: AccountId,
    senderHash: string,
    limit: number,
  ): AsyncResult<readonly MessageId[], StorageError>;
}
