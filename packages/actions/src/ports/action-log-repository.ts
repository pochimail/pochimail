import type { AsyncResult, Page, PageRequest } from "@pochimail/kernel/common";
import type { NotFound, StorageError } from "@pochimail/kernel/errors";
import type { WorkspaceId } from "@pochimail/kernel/ids";
import type { ActionId, ActionLogId } from "../ids.ts";
import type { ActionLog } from "../model/action.ts";

export interface ActionLogReader {
  get(ws: WorkspaceId, id: ActionLogId): AsyncResult<ActionLog, StorageError | NotFound>;
  listForAction(
    ws: WorkspaceId,
    actionId: ActionId,
  ): AsyncResult<readonly ActionLog[], StorageError>;
  listForKey(
    ws: WorkspaceId,
    idempotencyKey: string,
  ): AsyncResult<readonly ActionLog[], StorageError>;
  listForBatch(ws: WorkspaceId, batchId: string): AsyncResult<readonly ActionLog[], StorageError>;
  lastSeq(ws: WorkspaceId): AsyncResult<number, StorageError>;
  listPending(ws: WorkspaceId, bootSeq: number): AsyncResult<readonly ActionLog[], StorageError>;
  /** Every attempt to send this pending action failed before reaching the provider. */
  isUnsent(ws: WorkspaceId, idempotencyKey: string): AsyncResult<boolean, StorageError>;
  hasApplied(ws: WorkspaceId, accountIds?: readonly string[]): AsyncResult<boolean, StorageError>;
  list(ws: WorkspaceId, page: PageRequest): AsyncResult<Page<ActionLog>, StorageError>;
}
interface ActionLogWriter {
  append(entry: ActionLog): AsyncResult<void, StorageError>;
  setUnsent(
    ws: WorkspaceId,
    idempotencyKey: string,
    unsent: boolean,
  ): AsyncResult<void, StorageError>;
}
export type ActionLogRepository = ActionLogReader & ActionLogWriter;
