import type { AsyncResult } from "@pochimail/kernel/common";
import type { Cancelled, StorageError } from "@pochimail/kernel/errors";
import type { AccountId, WorkspaceId } from "@pochimail/kernel/ids";
import { ok } from "@pochimail/kernel/result";
import type { CleanupUnitOfWork } from "../ports/unit-of-work.ts";

export class UnkeepSender {
  constructor(private readonly deps: { readonly uow: CleanupUnitOfWork }) {}

  execute(
    workspaceId: WorkspaceId,
    accountId: AccountId,
    senderKey: string,
  ): AsyncResult<void, StorageError | Cancelled> {
    return this.deps.uow.run(async (tx) => {
      const { keepRules, senderDomains } = tx.repositories;
      const value = senderKey.slice(2);
      const hashes = senderKey.startsWith("d:")
        ? await senderDomains.hashesOf(workspaceId, accountId, value)
        : ok([value]);
      if (!hashes.ok) return hashes;
      for (const hash of hashes.value) {
        const removed = await keepRules.remove(workspaceId, accountId, hash);
        if (!removed.ok) return removed;
      }
      return ok(undefined);
    });
  }
}
