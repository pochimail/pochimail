import type { AsyncResult } from "@pochimail/kernel/common";
import type { StorageError } from "@pochimail/kernel/errors";
import type { AccountId, WorkspaceId } from "@pochimail/kernel/ids";
import type { AttachmentCatalog, OtherTypes } from "../ports/attachment-catalog.ts";

/** Pictures under this size are most likely logos and signatures, not photos or scans. */
export const SMALL_PICTURE_BYTES = 50_000;

/** The documents of kind Other by type, with how many are hidden: stored counts only. */
export class ListOtherTypes {
  constructor(private readonly deps: { readonly catalog: Pick<AttachmentCatalog, "otherTypes"> }) {}

  execute(
    ws: WorkspaceId,
    accountIds: readonly AccountId[],
  ): AsyncResult<OtherTypes, StorageError> {
    return this.deps.catalog.otherTypes(ws, accountIds, SMALL_PICTURE_BYTES);
  }
}
