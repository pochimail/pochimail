import type { AsyncResult } from "@pochimail/kernel/common";
import type { Cancelled, StorageError } from "@pochimail/kernel/errors";
import type { AccountId, WorkspaceId } from "@pochimail/kernel/ids";
import { ok } from "@pochimail/kernel/result";
import type { ConnectionMark } from "../policies/connections.ts";
import type { ConnectionUnitOfWork } from "../ports/connection-unit-of-work.ts";

export interface MarkBefore {
  readonly accountId: AccountId;
  readonly mark: ConnectionMark | null;
}

export class MarkConnection {
  constructor(private readonly deps: { readonly uow: ConnectionUnitOfWork }) {}

  async execute(
    workspaceId: WorkspaceId,
    accountIds: readonly AccountId[],
    domain: string,
    mark: ConnectionMark | null,
  ): AsyncResult<readonly MarkBefore[], StorageError | Cancelled> {
    const { connections, connectionMarks } = this.deps.uow.reads;
    const found = await connections.proofs(workspaceId, accountIds, {
      exceptDomains: [],
      domain,
    });
    if (!found.ok) return found;
    const stored = await connectionMarks.list(workspaceId, accountIds);
    if (!stored.ok) return stored;
    const was = [...new Set(found.value.map(({ accountId }) => accountId))].map((accountId) => ({
      accountId,
      mark:
        stored.value.find((m) => m.accountId === accountId && m.domain === domain)?.mark ?? null,
    }));
    return this.deps.uow.run(async (tx) => {
      for (const { accountId } of was) {
        const set = await tx.repositories.connectionMarks.set(workspaceId, {
          accountId,
          domain,
          mark,
        });
        if (!set.ok) return set;
      }
      return ok(was);
    });
  }
}
