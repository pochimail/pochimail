import type { AsyncResult } from "@pochimail/kernel/common";
import type { StorageError } from "@pochimail/kernel/errors";
import type { AccountId, WorkspaceId } from "@pochimail/kernel/ids";
import type { AttachmentCatalog } from "../ports/attachment-catalog.ts";

/** Undoes one hide: shows again exactly the pictures it hid, and no other. */
export class ShowHiddenPictures {
  constructor(private readonly deps: { readonly catalog: Pick<AttachmentCatalog, "showHidden"> }) {}

  execute(
    ws: WorkspaceId,
    accountIds: readonly AccountId[],
    at: string,
  ): AsyncResult<number, StorageError> {
    return this.deps.catalog.showHidden(ws, accountIds, at);
  }
}
