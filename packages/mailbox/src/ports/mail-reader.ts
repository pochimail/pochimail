import type { AsyncResult, CancelSignal } from "@pochimail/kernel/common";
import type { MessageId } from "@pochimail/kernel/ids";
import type { IncomingMessage } from "../model/message.ts";

export interface SyncCursor {
  readonly scope: string;
  readonly token: string;
}

export interface SyncBatch {
  readonly messages: readonly IncomingMessage[];
  readonly nextCursor: SyncCursor;
  readonly hasMore: boolean;
  readonly restarted: boolean;
}

/** One page of the mail whose subject holds one of the words; `next` is null after the last. */
export interface SubjectMatches {
  readonly messages: readonly IncomingMessage[];
  readonly next: string | null;
}

/** One page of the ids of the mail the user or the provider flagged; `next` is null after the last. */
export interface FlaggedIds {
  readonly ids: readonly MessageId[];
  readonly next: string | null;
}

export interface MailReader<E extends Error = Error> {
  sync(cursor: SyncCursor | null, signal: CancelSignal): AsyncResult<SyncBatch, E>;
  searchSubjects(
    terms: readonly string[],
    page: string | null,
    signal: CancelSignal,
  ): AsyncResult<SubjectMatches, E>;
  flaggedIds(page: string | null, signal: CancelSignal): AsyncResult<FlaggedIds, E>;
  fetchBody(messageId: MessageId, signal: CancelSignal): AsyncResult<string, E>;
}

/** Server push (ADR 0004). It only says "changed"; `sync` reads what did. */
export interface MailPush<E extends Error = Error> {
  /** Stays connected, and settles once the connection ends or `signal` aborts. */
  watch(onChange: () => void, signal: CancelSignal): AsyncResult<void, E>;
}
