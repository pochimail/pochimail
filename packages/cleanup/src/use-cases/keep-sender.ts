import type { Clock } from "@pochimail/kernel/clock";
import type { AsyncResult } from "@pochimail/kernel/common";
import type { Cancelled, StorageError } from "@pochimail/kernel/errors";
import type { AccountId, WorkspaceId } from "@pochimail/kernel/ids";
import { ok } from "@pochimail/kernel/result";
import type { CleanupUnitOfWork } from "../ports/unit-of-work.ts";

/** Marks a sender Keep: it is never proposed again, and an unsubscribe from it is refused (ADR 0013). Saying it twice changes nothing. */
export class KeepSender {
  constructor(private readonly deps: { readonly uow: CleanupUnitOfWork; readonly clock: Clock }) {}

  execute(
    workspaceId: WorkspaceId,
    accountId: AccountId,
    senderHash: string,
  ): AsyncResult<void, StorageError | Cancelled> {
    const { uow, clock } = this.deps;
    return uow.run(async (tx) => {
      const saved = await tx.repositories.keepRules.save({
        schemaVersion: 1,
        workspaceId,
        accountId,
        senderHash,
        ruleType: "manual",
        createdAt: clock.now().toISOString(),
      });
      return saved.ok ? ok(undefined) : saved;
    });
  }
}
