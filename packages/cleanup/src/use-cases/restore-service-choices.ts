import type { AsyncResult } from "@pochimail/kernel/common";
import type { Cancelled, StorageError } from "@pochimail/kernel/errors";
import type { WorkspaceId } from "@pochimail/kernel/ids";
import type { CleanupUnitOfWork } from "../ports/unit-of-work.ts";
import { type AccountServiceChange, changeServiceChoices } from "./change-service-choices.ts";

export class RestoreServiceChoices {
  constructor(private readonly deps: { readonly uow: CleanupUnitOfWork }) {}

  execute(
    workspaceId: WorkspaceId,
    domain: string,
    was: readonly AccountServiceChange[],
  ): AsyncResult<unknown, StorageError | Cancelled> {
    return this.deps.uow.run((tx) => changeServiceChoices(tx, workspaceId, domain, was));
  }
}
