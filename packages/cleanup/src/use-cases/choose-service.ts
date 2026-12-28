import type { AsyncResult } from "@pochimail/kernel/common";
import type { Cancelled, StorageError } from "@pochimail/kernel/errors";
import type { AccountId, WorkspaceId } from "@pochimail/kernel/ids";
import type { CleanupUnitOfWork } from "../ports/unit-of-work.ts";
import {
  type AccountServiceChange,
  changeServiceChoices,
  type ServiceChange,
} from "./change-service-choices.ts";

export class ChooseService {
  constructor(private readonly deps: { readonly uow: CleanupUnitOfWork }) {}

  // Changes only the accounts that have the service, and answers what each one had.
  execute(
    workspaceId: WorkspaceId,
    accountIds: readonly AccountId[],
    domain: string,
    change: ServiceChange,
  ): AsyncResult<readonly AccountServiceChange[], StorageError | Cancelled> {
    return this.deps.uow.run(async (tx) => {
      const changes: AccountServiceChange[] = [];
      for (const accountId of accountIds) {
        const hashes = await tx.repositories.senderDomains.hashesOf(workspaceId, accountId, domain);
        if (!hashes.ok) return hashes;
        if (hashes.value.length > 0) changes.push({ ...change, accountId });
      }
      return changeServiceChoices(tx, workspaceId, domain, changes);
    });
  }
}
