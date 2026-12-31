import type { AsyncResult, CancelSignal, Page, PageRequest } from "@pochimail/kernel/common";
import type { NotFound, StorageError } from "@pochimail/kernel/errors";
import type { AccountId, MessageId, TopicId, WorkspaceId } from "@pochimail/kernel/ids";
import type { IncomingMessage, Message } from "../model/message.ts";
import type { MailboxPlace } from "./mail-reader.ts";

export interface MessageQuery extends PageRequest {
  readonly accountId: AccountId;
  readonly category?: string;
  readonly senderAddress?: string;
  readonly afterSequence?: number;
  readonly throughSequence?: number;
}
export interface MessageReader {
  get(ws: WorkspaceId, id: MessageId): AsyncResult<Message, StorageError | NotFound>;
  query(
    ws: WorkspaceId,
    query: MessageQuery,
    signal?: CancelSignal,
  ): AsyncResult<Page<Message>, StorageError>;
  latestSequence(ws: WorkspaceId, accountId: AccountId): AsyncResult<number, StorageError>;
  /** Who sent each message and to which account, in one read; unknown ids are left out. */
  listSenderKeys(
    ws: WorkspaceId,
    ids: readonly MessageId[],
  ): AsyncResult<readonly Pick<Message, "id" | "accountId" | "senderHash">[], StorageError>;
  /** The stored messages of the account that are marked as trashed. */
  listTrashedIds(
    ws: WorkspaceId,
    accountId: AccountId,
  ): AsyncResult<readonly MessageId[], StorageError>;
  countByCategory(
    ws: WorkspaceId,
    accountIds: readonly AccountId[],
  ): AsyncResult<Readonly<Record<string, number>>, StorageError>;
  countByTopic(
    ws: WorkspaceId,
    accountIds: readonly AccountId[],
  ): AsyncResult<Readonly<Record<string, number>>, StorageError>;
}
interface MessageWriter {
  upsertMany(
    messages: readonly IncomingMessage[],
    signal?: CancelSignal,
  ): AsyncResult<void, StorageError>;
  /** Writes only the account event of messages already stored; unknown ids are left alone. */
  markAccountEvents(
    ws: WorkspaceId,
    accountId: AccountId,
    found: readonly Pick<IncomingMessage, "id" | "accountEvent">[],
  ): AsyncResult<void, StorageError>;
  /** Marks messages already stored as flagged; unknown ids are left alone. */
  markFlagged(
    ws: WorkspaceId,
    accountId: AccountId,
    ids: readonly MessageId[],
  ): AsyncResult<void, StorageError>;
  /** Every stored message whose flag was never read becomes not flagged. */
  settleFlagged(ws: WorkspaceId, accountId: AccountId): AsyncResult<void, StorageError>;
  /** Marks stored messages as trashed; unknown ids are left alone. */
  markTrashed(
    ws: WorkspaceId,
    accountId: AccountId,
    ids: readonly MessageId[],
  ): AsyncResult<void, StorageError>;
  /**
   * Writes where the account's mail is, all at once, and returns the stored ids in none of the places.
   * Of the mail listed outside the trash, only `restorable` loses its trashed mark: the rest was
   * trashed after the places were read.
   */
  applyMailboxState(
    ws: WorkspaceId,
    accountId: AccountId,
    places: Readonly<Record<MailboxPlace, readonly MessageId[]>>,
    restorable: readonly MessageId[],
  ): AsyncResult<readonly MessageId[], StorageError>;
  setCategory(
    ws: WorkspaceId,
    id: MessageId,
    category: string,
  ): AsyncResult<void, StorageError | NotFound>;
  setTopics(
    ws: WorkspaceId,
    id: MessageId,
    topicIds: readonly TopicId[],
  ): AsyncResult<void, StorageError | NotFound>;
}

export type MessageRepository = MessageReader & MessageWriter;
