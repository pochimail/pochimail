import type { AsyncResult } from "@pochimail/kernel/common";
import type { StorageError } from "@pochimail/kernel/errors";
import type { AccountId, MessageId, WorkspaceId } from "@pochimail/kernel/ids";

/** One company (else one sender) whose mail carries documents, aggregated by the store: counts and dates only (ADR 0014). */
export interface DocumentSender {
  readonly accountId: AccountId;
  /** `d:<domain>` for a company, `s:<keyed digest>` for one sender: never an address (ADR 0014). */
  readonly senderKey: string;
  /** The company's registrable domain when known: shown before any name has been read. */
  readonly domain: string | null;
  /** The group's newest message with a document: the one id a screen reads the sender's display name from. */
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
    senderKey: string,
    limit: number,
  ): AsyncResult<readonly MessageId[], StorageError>;
}
