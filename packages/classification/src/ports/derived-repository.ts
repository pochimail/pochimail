import type { AsyncResult, Page, PageRequest } from "@pochimail/kernel/common";
import type { NotFound, StorageError } from "@pochimail/kernel/errors";
import type { AccountId, MessageId, WorkspaceId } from "@pochimail/kernel/ids";
import type { DerivedMessage } from "../model/derived.ts";

export interface DerivedReader {
  get(ws: WorkspaceId, id: MessageId): AsyncResult<DerivedMessage, StorageError | NotFound>;
  listForMessages(
    ws: WorkspaceId,
    ids: readonly MessageId[],
  ): AsyncResult<readonly DerivedMessage[], StorageError>;
  list(
    ws: WorkspaceId,
    accountId: AccountId,
    page: PageRequest,
  ): AsyncResult<Page<DerivedMessage>, StorageError>;
}
export interface DerivedWriter {
  save(derived: DerivedMessage): AsyncResult<void, StorageError>;
}
export type DerivedRepository = DerivedReader & DerivedWriter;
