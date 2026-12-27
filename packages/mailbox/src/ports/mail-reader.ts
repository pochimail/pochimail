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

export interface MailReader<E extends Error = Error> {
  sync(cursor: SyncCursor | null, signal: CancelSignal): AsyncResult<SyncBatch, E>;
  fetchBody(messageId: MessageId, signal: CancelSignal): AsyncResult<string, E>;
}

/** Server push (ADR 0004). It only says "changed"; `sync` reads what did. */
export interface MailPush<E extends Error = Error> {
  /** Stays connected, and settles once the connection ends or `signal` aborts. */
  watch(onChange: () => void, signal: CancelSignal): AsyncResult<void, E>;
}
