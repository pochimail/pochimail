import type { AsyncResult } from "@pochimail/kernel/common";
import type { StorageError } from "@pochimail/kernel/errors";
import type { WorkspaceId } from "@pochimail/kernel/ids";
import type {
  AttachmentCatalog,
  CatalogFilter,
  CatalogGroup,
  Grouping,
} from "../ports/attachment-catalog.ts";

/** The stored documents counted by kind, sender domain or date: the store alone answers, with no provider call. */
export class ListDocumentGroups {
  constructor(private readonly deps: { readonly catalog: Pick<AttachmentCatalog, "groups"> }) {}

  execute(
    ws: WorkspaceId,
    by: Grouping,
    filter: CatalogFilter,
  ): AsyncResult<readonly CatalogGroup[], StorageError> {
    return this.deps.catalog.groups(ws, by, filter);
  }
}
