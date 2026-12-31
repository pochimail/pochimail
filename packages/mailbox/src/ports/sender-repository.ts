import type { AsyncResult, Page, PageRequest } from "@pochimail/kernel/common";
import type { NotFound, StorageError } from "@pochimail/kernel/errors";
import type { AccountId, MessageId, WorkspaceId } from "@pochimail/kernel/ids";
import type { SenderStats } from "../model/sender-stats.ts";

export interface SenderOfMessage {
  readonly fromOwner: boolean | undefined;
  readonly stats: SenderStats | undefined;
}

export interface SenderReader {
  get(
    ws: WorkspaceId,
    accountId: AccountId,
    address: string,
  ): AsyncResult<SenderStats, StorageError | NotFound>;
  list(
    ws: WorkspaceId,
    accountId: AccountId,
    page: PageRequest,
  ): AsyncResult<Page<SenderStats>, StorageError>;
  ofMessage(
    ws: WorkspaceId,
    id: MessageId,
    ownerAddress: string,
  ): AsyncResult<SenderOfMessage, StorageError | NotFound>;
}
interface SenderWriter {
  upsert(stats: SenderStats): AsyncResult<void, StorageError>;
  /**
   * Records who the owner answered: a sender whose mail is followed by the owner's in the same
   * thread. Counts only rise. Returns how many senders were answered for the first time.
   */
  countReplies(
    ws: WorkspaceId,
    accountId: AccountId,
    ownerAddress: string,
  ): AsyncResult<number, StorageError>;
}

export type SenderRepository = SenderReader & SenderWriter;
