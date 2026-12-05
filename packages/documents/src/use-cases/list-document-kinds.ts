import type { AsyncResult } from "@pochimail/kernel/common";
import type { StorageError } from "@pochimail/kernel/errors";
import type { AccountId, WorkspaceId } from "@pochimail/kernel/ids";
import { ok } from "@pochimail/kernel/result";
import { DOCUMENT_KINDS, type DocumentKind } from "../model/document-kind.ts";
import type { DocumentFolders } from "../model/folders.ts";
import type { Destination } from "../policies/destination.ts";
import type { AttachmentCatalog } from "../ports/attachment-catalog.ts";
import type { ResolveDestinations } from "./resolve-destinations.ts";

interface KindSummary {
  readonly kind: DocumentKind;
  readonly count: number;
  readonly saved: number;
  /** Where this kind is saved to; null until a folder is chosen. */
  readonly destination: Destination | null;
}

export interface DocumentKinds {
  /** Every kind, in a fixed order, with 0 for a kind without documents. */
  readonly kinds: readonly KindSummary[];
  /** The folder of every kind without one of its own. */
  readonly fallback: string | null;
  /** The rules as the person set them. */
  readonly folders: DocumentFolders;
  /** Messages with a document that have not been read yet: their documents are not counted. */
  readonly unread: number;
}

/** The documents counted per kind with their folders, from the store alone: no provider call, whatever the mailbox size. */
export class ListDocumentKinds {
  constructor(
    private readonly deps: {
      readonly catalog: Pick<AttachmentCatalog, "kinds" | "unreadCount">;
      readonly destinations: Pick<ResolveDestinations, "execute">;
    },
  ) {}

  async execute(
    ws: WorkspaceId,
    accountIds: readonly AccountId[],
  ): AsyncResult<DocumentKinds, StorageError> {
    const counted = await this.deps.catalog.kinds(ws, accountIds);
    if (!counted.ok) return counted;
    const unread = await this.deps.catalog.unreadCount(ws, accountIds);
    if (!unread.ok) return unread;
    const destinations = await this.deps.destinations.execute(ws);
    if (!destinations.ok) return destinations;
    return ok({
      kinds: DOCUMENT_KINDS.map((kind) => {
        const found = counted.value.find((each) => each.kind === kind);
        return {
          kind,
          count: found?.count ?? 0,
          saved: found?.saved ?? 0,
          destination: destinations.value.of[kind],
        };
      }),
      fallback: destinations.value.fallback,
      folders: destinations.value.folders,
      unread: unread.value,
    });
  }
}
