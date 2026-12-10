import type { AsyncResult } from "@pochimail/kernel/common";
import type { StorageError } from "@pochimail/kernel/errors";
import type { WorkspaceId } from "@pochimail/kernel/ids";
import type { Account } from "../model/account.ts";
import type { AccountsUnitOfWork } from "../ports/unit-of-work.ts";

export class ListAccounts {
  constructor(private readonly deps: { readonly uow: AccountsUnitOfWork }) {}

  execute(workspaceId: WorkspaceId): AsyncResult<readonly Account[], StorageError> {
    return this.deps.uow.reads.accounts.list(workspaceId);
  }
}
