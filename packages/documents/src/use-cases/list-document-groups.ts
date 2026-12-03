import type { AsyncResult } from "@pochimail/kernel/common";
import type { StorageError } from "@pochimail/kernel/errors";
import type { WorkspaceId } from "@pochimail/kernel/ids";
import { ok } from "@pochimail/kernel/result";
import type {
  AttachmentCatalog,
  CatalogFilter,
  CatalogGroup,
  Grouping,
} from "../ports/attachment-catalog.ts";

/** One group page fits the IPC answer's limit; the screen asks again with `nextOffset` for the rest. */
export const GROUP_PAGE_SIZE = 5000;

export interface DocumentGroupPage {
  readonly groups: readonly CatalogGroup[];
  /** Where the next page starts, or null at the end. */
  readonly nextOffset: number | null;
}

/** The stored documents counted by kind, sender domain or date: the store alone answers, with no provider call. */
export class ListDocumentGroups {
  constructor(private readonly deps: { readonly catalog: Pick<AttachmentCatalog, "groups"> }) {}

  async execute(
    ws: WorkspaceId,
    by: Grouping,
    filter: CatalogFilter,
    request: { readonly offset: number },
  ): AsyncResult<DocumentGroupPage, StorageError> {
    const limit = GROUP_PAGE_SIZE;
    const found = await this.deps.catalog.groups(ws, by, filter, {
      offset: request.offset,
      limit,
    });
    if (!found.ok) return found;
    return ok({
      groups: found.value,
      nextOffset: found.value.length < limit ? null : request.offset + limit,
    });
  }
}
