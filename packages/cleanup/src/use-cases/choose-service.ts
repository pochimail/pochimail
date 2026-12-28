import type { AsyncResult } from "@pochimail/kernel/common";
import type { Cancelled, StorageError } from "@pochimail/kernel/errors";
import type { AccountId, WorkspaceId } from "@pochimail/kernel/ids";
import { ok } from "@pochimail/kernel/result";
import type { ServiceChoice } from "../ports/service-choice-repository.ts";
import type { CleanupUnitOfWork } from "../ports/unit-of-work.ts";

export class ChooseService {
  constructor(private readonly deps: { readonly uow: CleanupUnitOfWork }) {}

  execute(
    workspaceId: WorkspaceId,
    accountIds: readonly AccountId[],
    choice: Omit<ServiceChoice, "accountId">,
  ): AsyncResult<void, StorageError | Cancelled> {
    return this.deps.uow.run(async (tx) => {
      const { serviceChoices } = tx.repositories;
      for (const accountId of accountIds) {
        const saved =
          choice.level === null && !choice.pinned
            ? await serviceChoices.remove(workspaceId, accountId, choice.domain)
            : await serviceChoices.save(workspaceId, { accountId, ...choice });
        if (!saved.ok) return saved;
      }
      return ok(undefined);
    });
  }
}
