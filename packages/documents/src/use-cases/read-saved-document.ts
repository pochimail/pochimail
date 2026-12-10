import type { AsyncResult } from "@pochimail/kernel/common";
import type { StorageError } from "@pochimail/kernel/errors";
import type { AccountId, WorkspaceId } from "@pochimail/kernel/ids";
import { ok } from "@pochimail/kernel/result";
import { parseDocumentId } from "../model/saved-document.ts";
import { baseKindOf, extensionOf } from "../policies/document-kind.ts";
import { pictureSizeOf } from "../policies/picture-size.ts";
import type { FolderWriter } from "../ports/folder-writer.ts";
import type { SavedDocumentStore } from "../ports/saved-document-store.ts";

export const PREVIEW_MAX_BYTES = 700_000;

export const PREVIEW_MAX_PIXELS = 40_000_000;

export class ReadSavedDocument {
  constructor(
    private readonly deps: {
      readonly store: Pick<SavedDocumentStore, "get">;
      readonly writer: Pick<FolderWriter, "read">;
    },
  ) {}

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
    if (!bytes.ok || bytes.value === null) return bytes;
    const size = pictureSizeOf(bytes.value);
    return ok(size !== null && size.width * size.height <= PREVIEW_MAX_PIXELS ? bytes.value : null);
  }
}
