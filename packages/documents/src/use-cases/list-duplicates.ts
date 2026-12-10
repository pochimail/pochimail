import type { AsyncResult } from "@pochimail/kernel/common";
import type { StorageError } from "@pochimail/kernel/errors";
import type { AccountId, WorkspaceId } from "@pochimail/kernel/ids";
import type { AttachmentCatalog, DuplicateGroup } from "../ports/attachment-catalog.ts";

export const DUPLICATE_PAGE_SIZE = 50;

export class ListDuplicates {
  constructor(private readonly deps: { readonly catalog: Pick<AttachmentCatalog, "duplicates"> }) {}

  execute(
    ws: WorkspaceId,
    accountIds: readonly AccountId[],
    page: { readonly offset: number; readonly limit: number },
  ): AsyncResult<readonly DuplicateGroup[], StorageError> {
    return this.deps.catalog.duplicates(ws, accountIds, page);
  }
}
