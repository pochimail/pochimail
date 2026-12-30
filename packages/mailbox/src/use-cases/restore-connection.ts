import type { AsyncResult } from "@pochimail/kernel/common";
import type { Cancelled, StorageError } from "@pochimail/kernel/errors";
import type { AccountId, WorkspaceId } from "@pochimail/kernel/ids";
import { ok } from "@pochimail/kernel/result";
import type { ConnectionUnitOfWork } from "../ports/connection-unit-of-work.ts";

export class RestoreConnection {
  constructor(private readonly deps: { readonly uow: ConnectionUnitOfWork }) {}

  execute(
    workspaceId: WorkspaceId,
    accountIds: readonly AccountId[],
    domain: string,
  ): AsyncResult<void, StorageError | Cancelled> {
    return this.deps.uow.run(async (tx) => {
      for (const accountId of accountIds) {
        const removed = await tx.repositories.connectionDismissals.remove(workspaceId, {
          accountId,
          domain,
        });
        if (!removed.ok) return removed;
      }
      return ok(undefined);
    });
  }
}
