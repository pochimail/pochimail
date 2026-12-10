import type { AsyncResult } from "@pochimail/kernel/common";
import type { NotFound, StorageError } from "@pochimail/kernel/errors";
import type { AccountId, WorkspaceId } from "@pochimail/kernel/ids";
import type { Account } from "../model/account.ts";

export interface AccountReader {
  get(ws: WorkspaceId, id: AccountId): AsyncResult<Account, StorageError | NotFound>;
  list(ws: WorkspaceId): AsyncResult<readonly Account[], StorageError>;
}
export interface AccountWriter {
  save(account: Account): AsyncResult<void, StorageError>;
  remove(ws: WorkspaceId, id: AccountId): AsyncResult<void, StorageError>;
}

export type AccountRepository = AccountReader & AccountWriter;
