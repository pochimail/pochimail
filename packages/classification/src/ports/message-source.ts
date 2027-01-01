import type { AsyncResult } from "@pochimail/kernel/common";
import type { NotFound, StorageError } from "@pochimail/kernel/errors";
import type { AccountId, MessageId, TopicId, WorkspaceId } from "@pochimail/kernel/ids";
import type { ClassifiableMessage, SignalFacts } from "../model/message-facts.ts";

export interface TypeCounts {
  readonly classified: Readonly<Record<string, number>>;
  readonly unclassified: number;
}

export interface MessageSource extends UnclassifiedSource {
  get(ws: WorkspaceId, id: MessageId): AsyncResult<ClassifiableMessage, StorageError | NotFound>;
  /** Only mail whose sender and subject are held: what is not is left out, never made up. */
  readContent(
    ws: WorkspaceId,
    ids: readonly MessageId[],
  ): AsyncResult<readonly ClassifiableMessage[], StorageError | NotFound>;
  countByType(
    ws: WorkspaceId,
    accountIds: readonly AccountId[],
    receivedSince?: string,
  ): AsyncResult<TypeCounts, StorageError>;
  countByTopic(
    ws: WorkspaceId,
    accountIds: readonly AccountId[],
  ): AsyncResult<Readonly<Record<string, number>>, StorageError>;
}

interface UnclassifiedSource {
  /** Mail the provider did not return since `retryBefore` is left out. */
  listUnclassified(
    ws: WorkspaceId,
    accountId: AccountId,
    limit: number,
    retryBefore: string,
  ): AsyncResult<readonly MessageId[], StorageError>;
}

export interface MessageLabeler {
  setCategory(
    ws: WorkspaceId,
    id: MessageId,
    category: string,
  ): AsyncResult<void, StorageError | NotFound>;
  markUnreadable(
    ws: WorkspaceId,
    ids: readonly MessageId[],
    at: string,
  ): AsyncResult<void, StorageError>;
  setTopics(
    ws: WorkspaceId,
    id: MessageId,
    topicIds: readonly TopicId[],
  ): AsyncResult<void, StorageError | NotFound>;
}

export interface SignalFactsSource {
  forMessages(
    ws: WorkspaceId,
    accountId: AccountId,
    ids: readonly MessageId[],
  ): AsyncResult<readonly SignalFacts[], StorageError | NotFound>;
  listDecided(
    ws: WorkspaceId,
    accountId: AccountId,
    after: MessageId | undefined,
    limit: number,
  ): AsyncResult<readonly MessageId[], StorageError>;
}
