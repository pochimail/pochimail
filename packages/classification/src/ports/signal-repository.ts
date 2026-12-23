import type { AsyncResult } from "@pochimail/kernel/common";
import type { StorageError } from "@pochimail/kernel/errors";
import type { MessageId, WorkspaceId } from "@pochimail/kernel/ids";
import type { StoredSignal } from "../model/signal.ts";

export interface SignalReader {
  listForMessages(
    ws: WorkspaceId,
    messageIds: readonly MessageId[],
  ): AsyncResult<readonly StoredSignal[], StorageError>;
}
export interface SignalWriter {
  replaceForMessages(
    ws: WorkspaceId,
    messageIds: readonly MessageId[],
    signals: readonly StoredSignal[],
  ): AsyncResult<void, StorageError>;
}
export type SignalRepository = SignalReader & SignalWriter;
