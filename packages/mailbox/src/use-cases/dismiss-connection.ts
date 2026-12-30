import type { AsyncResult } from "@pochimail/kernel/common";
import type { Cancelled, StorageError } from "@pochimail/kernel/errors";
import type { AccountId, WorkspaceId } from "@pochimail/kernel/ids";
import { ok } from "@pochimail/kernel/result";
import type { ConnectionUnitOfWork } from "../ports/connection-unit-of-work.ts";

export class DismissConnection {
  constructor(private readonly deps: { readonly uow: ConnectionUnitOfWork }) {}

  async execute(
    workspaceId: WorkspaceId,
    accountIds: readonly AccountId[],
    domain: string,
  ): AsyncResult<readonly AccountId[], StorageError | Cancelled> {
    const found = await this.deps.uow.reads.connections.proofs(workspaceId, accountIds, {
      exceptDomains: [],
      domain,
    });
    if (!found.ok) return found;
    const holding = [...new Set(found.value.map(({ accountId }) => accountId))];
    return this.deps.uow.run(async (tx) => {
      for (const accountId of holding) {
        const added = await tx.repositories.connectionDismissals.add(workspaceId, {
          accountId,
          domain,
        });
        if (!added.ok) return added;
      }
      return ok(holding);
    });
  }
}
