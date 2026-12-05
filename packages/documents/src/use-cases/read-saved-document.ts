import type { AsyncResult } from "@pochimail/kernel/common";
import type { StorageError } from "@pochimail/kernel/errors";
import type { AccountId, WorkspaceId } from "@pochimail/kernel/ids";
import { ok } from "@pochimail/kernel/result";
import { parseDocumentId } from "../model/saved-document.ts";
import { baseKindOf, extensionOf } from "../policies/document-kind.ts";
import type { FolderWriter } from "../ports/folder-writer.ts";
import type { SavedDocumentStore } from "../ports/saved-document-store.ts";

/** Larger files are not read back: a preview message must fit the IPC limit once encoded. */
export const PREVIEW_MAX_BYTES = 700_000;

/** The bytes of a picture saved on this device, so a screen can draw it. Only an image, only a file Pochimail saved: PDFs are not drawn (ADR 0022). */
export class ReadSavedDocument {
  constructor(
    private readonly deps: {
      readonly store: Pick<SavedDocumentStore, "get">;
      readonly writer: Pick<FolderWriter, "read">;
    },
  ) {}

  /** Null when there is nothing to show: not saved here, not placed yet, moved away, too big or not a picture. */
  async execute(
    ws: WorkspaceId,
    request: { readonly accountId: AccountId; readonly id: string },
  ): AsyncResult<Uint8Array | null, StorageError> {
    const parsed = parseDocumentId(request.id);
    if (parsed === null) return ok(null);
    const saved = await this.deps.store.get(ws, { accountId: request.accountId, ...parsed });
    if (!saved.ok) return saved;
    if (saved.value === null || saved.value.path === null) return ok(null);
    if (baseKindOf("", extensionOf(saved.value.path)) !== "image") return ok(null);
    const bytes = await this.deps.writer.read(
      saved.value.destination,
      saved.value.path,
      PREVIEW_MAX_BYTES,
    );
    if (!bytes.ok) return bytes;
    return bytes;
  }
}
