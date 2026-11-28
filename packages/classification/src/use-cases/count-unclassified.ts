import type { AsyncResult } from "@pochimail/kernel/common";
import type { StorageError } from "@pochimail/kernel/errors";
import type { AccountId, WorkspaceId } from "@pochimail/kernel/ids";
import { ok } from "@pochimail/kernel/result";
import type { ClassificationUnitOfWork } from "../ports/unit-of-work.ts";

/** How many emails of the selected accounts have no type yet: shown as "not classified yet", never as a type. */
export class CountUnclassified {
  constructor(private readonly deps: { readonly uow: ClassificationUnitOfWork }) {}

  async execute(
    workspaceId: WorkspaceId,
    accountIds: readonly AccountId[],
  ): AsyncResult<number, StorageError> {
    const counted = await this.deps.uow.reads.messages.countByType(workspaceId, accountIds);
    return counted.ok ? ok(counted.value.unclassified) : counted;
  }
}
