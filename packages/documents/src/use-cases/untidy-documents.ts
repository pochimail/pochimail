import type { AsyncResult, CancelSignal } from "@pochimail/kernel/common";
import { Cancelled, type StorageError } from "@pochimail/kernel/errors";
import type { WorkspaceId } from "@pochimail/kernel/ids";
import { err, ok } from "@pochimail/kernel/result";
import { groupBy } from "../policies/group-by.ts";
import type { FolderWriter } from "../ports/folder-writer.ts";
import type { SavedDocumentStore } from "../ports/saved-document-store.ts";

/**
 * Undoes one Tidy run: its files go back to the root of their folder, loose again, under their generated names (the original
 * names were never stored, ADR 0014). A file that is gone or cannot be moved stays where it is.
 */
export class UntidyDocuments {
  constructor(
    private readonly deps: {
      readonly store: SavedDocumentStore;
      readonly writer: FolderWriter;
    },
  ) {}

  async execute(
    ws: WorkspaceId,
    run: string,
    signal: CancelSignal,
  ): AsyncResult<{ readonly restored: number }, StorageError | Cancelled> {
    const { store, writer } = this.deps;
    const documents = await store.ofTidyRun(ws, run);
    if (!documents.ok) return documents;
    let restored = 0;
    const byFile = groupBy(documents.value, (d) => `${d.destination}\0${d.path}`);
    for (const group of byFile.values()) {
      if (signal.aborted) return err(new Cancelled());
      const first = group[0];
      if (first?.path == null) continue;
      const back = await writer.move(
        first.destination,
        first.path,
        [],
        first.path.split("/").pop() ?? first.path,
      );
      if (!back.ok) continue;
      for (const document of group) {
        const recorded = await store.relocate(ws, document, { path: null, tidyRun: null });
        if (!recorded.ok) return recorded;
      }
      restored += 1;
    }
    return ok({ restored });
  }
}
