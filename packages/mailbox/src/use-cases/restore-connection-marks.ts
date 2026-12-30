import type { AsyncResult } from "@pochimail/kernel/common";
import type { Cancelled, StorageError } from "@pochimail/kernel/errors";
import type { WorkspaceId } from "@pochimail/kernel/ids";
import { ok } from "@pochimail/kernel/result";
import type { ConnectionUnitOfWork } from "../ports/connection-unit-of-work.ts";
import type { MarkBefore } from "./mark-connection.ts";

export class RestoreConnectionMarks {
  constructor(private readonly deps: { readonly uow: ConnectionUnitOfWork }) {}

  execute(
    workspaceId: WorkspaceId,
    domain: string,
    was: readonly MarkBefore[],
  ): AsyncResult<void, StorageError | Cancelled> {
    return this.deps.uow.run(async (tx) => {
      for (const before of was) {
        const set = await tx.repositories.connectionMarks.set(workspaceId, { ...before, domain });
        if (!set.ok) return set;
      }
      return ok(undefined);
    });
  }
}
