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
  /** Ids the provider deleted for good. */
  readonly removed?: readonly MessageId[];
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

export type MailboxPlace = "inbox" | "trash" | "kept";

/** One page of the ids held in a place; "kept" is all the mail not in the trash, the inbox included. */
export interface MailboxStatePage {
  readonly place: MailboxPlace;
  readonly ids: readonly MessageId[];
  readonly next: string | null;
}

/** For a provider whose stored mail may have been archived or trashed without a sync seeing it. */
export interface MailboxStateReader<E extends Error = Error> {
  /** Walks every place, page after page. */
  mailboxState(page: string | null, signal: CancelSignal): AsyncResult<MailboxStatePage, E>;
  /** Which of these the provider no longer holds at all. */
  missingIds(ids: readonly MessageId[], signal: CancelSignal): AsyncResult<readonly MessageId[], E>;
}

export interface MailReader<E extends Error = Error> extends Partial<MailboxStateReader<E>> {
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
