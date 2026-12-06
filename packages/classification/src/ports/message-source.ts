import type { AsyncResult } from "@pochimail/kernel/common";
import type { NotFound, StorageError } from "@pochimail/kernel/errors";
import type { AccountId, MessageId, TopicId, WorkspaceId } from "@pochimail/kernel/ids";
import type { ClassifiableMessage, SignalFacts } from "../model/message-facts.ts";

export interface TypeCounts {
  /** Per type; a type with no email may be absent. */
  readonly classified: Readonly<Record<string, number>>;
  /** Mail with no decision yet (the model was unavailable, or the scan has not reached it). */
  readonly unclassified: number;
}

/** Read access to the mailbox's messages as plain data; the adapter maps from the mailbox rows. */
export interface MessageSource extends UnclassifiedSource {
  get(ws: WorkspaceId, id: MessageId): AsyncResult<ClassifiableMessage, StorageError | NotFound>;
  /**
   * Emails of the given accounts per type, counting only mail that has a decision, plus the mail that has none yet.
   * A stored label alone is not a type: it is a default until the classifier answers, so it is never counted as one.
   * With `receivedSince` (an ISO instant), only mail received from then on.
   */
  countByType(
    ws: WorkspaceId,
    accountIds: readonly AccountId[],
    receivedSince?: string,
  ): AsyncResult<TypeCounts, StorageError>;
  /** Emails per topic id for the given accounts; a topic with no email may be absent. */
  countByTopic(
    ws: WorkspaceId,
    accountIds: readonly AccountId[],
  ): AsyncResult<Readonly<Record<string, number>>, StorageError>;
}

/** Stored messages of an account that no classification was recorded for, so mail synced after the first scan is found. */
export interface UnclassifiedSource {
  /**
   * Ids of the account's messages that have no derived decision, in id order, at most `limit`. A message stops
   * being listed once it is classified, so a crash between sync and classify is repaired by the next call.
   */
  listUnclassified(
    ws: WorkspaceId,
    accountId: AccountId,
    limit: number,
  ): AsyncResult<readonly MessageId[], StorageError>;
}

export interface MessageLabeler {
  /** Records the type on the stored message under its stored `category` label. */
  setCategory(
    ws: WorkspaceId,
    id: MessageId,
    category: string,
  ): AsyncResult<void, StorageError | NotFound>;
  /** Replaces the topics of the stored message; an empty list leaves it in none. */
  setTopics(
    ws: WorkspaceId,
    id: MessageId,
    topicIds: readonly TopicId[],
  ): AsyncResult<void, StorageError | NotFound>;
}

export interface SignalFactsSource {
  /**
   * Facts of each given message of `accountId`, in id order; a message of another account is left
   * out. `NotFound` when the account or a message does not exist.
   */
  forMessages(
    ws: WorkspaceId,
    accountId: AccountId,
    ids: readonly MessageId[],
  ): AsyncResult<readonly SignalFacts[], StorageError | NotFound>;
  /**
   * Ids of the account's messages that have a stored decision, in id order, after `after` (from the start when
   * omitted), at most `limit`: one page of the walk that keeps signals current.
   */
  listDecided(
    ws: WorkspaceId,
    accountId: AccountId,
    after: MessageId | undefined,
    limit: number,
  ): AsyncResult<readonly MessageId[], StorageError>;
}
