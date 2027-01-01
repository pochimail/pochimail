import type { AsyncResult } from "@pochimail/kernel/common";
import type { StorageError } from "@pochimail/kernel/errors";
import type { AccountId, WorkspaceId } from "@pochimail/kernel/ids";
import type { SyncCursor } from "./mail-reader.ts";

/** Set once an account holds no type decided before sender and subject were always read. */
export const MISREAD_HEALED: SyncCursor = { scope: "resort", token: "done" };

export interface CursorReader {
  get(
    ws: WorkspaceId,
    accountId: AccountId,
    scope: string,
  ): AsyncResult<SyncCursor | null, StorageError>;
}
interface CursorWriter {
  set(ws: WorkspaceId, accountId: AccountId, cursor: SyncCursor): AsyncResult<void, StorageError>;
}

export type CursorRepository = CursorReader & CursorWriter;
