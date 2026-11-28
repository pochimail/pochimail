import type { AsyncResult } from "@pochimail/kernel/common";
import type { StorageError } from "@pochimail/kernel/errors";
import type { WorkspaceId } from "@pochimail/kernel/ids";
import type { SavedDocumentStore } from "../ports/saved-document-store.ts";

/**
 * The folder saves go to. A choice lives in memory; after a restart the folder of the last save stands in,
 * so the destination is the only thing stored (ADR 0014).
 */
export class FolderChoice {
  private readonly chosen = new Map<WorkspaceId, string>();

  constructor(
    private readonly deps: { readonly store: Pick<SavedDocumentStore, "lastDestination"> },
  ) {}

  choose(ws: WorkspaceId, folder: string): void {
    this.chosen.set(ws, folder);
  }

  async current(ws: WorkspaceId): AsyncResult<string | null, StorageError> {
    const chosen = this.chosen.get(ws);
    if (chosen !== undefined) return { ok: true, value: chosen };
    return this.deps.store.lastDestination(ws);
  }
}
