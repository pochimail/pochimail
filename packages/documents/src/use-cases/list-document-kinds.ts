import type { AsyncResult } from "@pochimail/kernel/common";
import type { StorageError } from "@pochimail/kernel/errors";
import type { AccountId, WorkspaceId } from "@pochimail/kernel/ids";
import { ok } from "@pochimail/kernel/result";
import { DOCUMENT_KINDS, type DocumentKind } from "../model/document-kind.ts";
import type { DocumentFolders } from "../model/folders.ts";
import type { Destination } from "../policies/destination.ts";
import type { AttachmentCatalog } from "../ports/attachment-catalog.ts";
import type { FolderWriter } from "../ports/folder-writer.ts";
import type { ResolveDestinations } from "./resolve-destinations.ts";

interface KindSummary {
  readonly kind: DocumentKind;
  readonly count: number;
  readonly saved: number;
  readonly destination: Destination | null;
}

interface UnreachableFolder {
  readonly folder: string;
  readonly kind: DocumentKind | null;
}

export interface DocumentKinds {
  readonly kinds: readonly KindSummary[];
  readonly fallback: string | null;
  readonly folders: DocumentFolders;
  readonly unread: number;
  readonly unreachable: UnreachableFolder | null;
}

export class ListDocumentKinds {
  constructor(
    private readonly deps: {
      readonly catalog: Pick<AttachmentCatalog, "kinds" | "unreadCount">;
      readonly destinations: Pick<ResolveDestinations, "execute">;
      readonly writer: Pick<FolderWriter, "reachable">;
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
    const { fallback, folders } = destinations.value;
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
      fallback,
      folders,
      unread: unread.value,
      unreachable: await this.firstUnreachable([
        ...DOCUMENT_KINDS.flatMap((kind) => {
          const folder = folders.kinds[kind];
          return folder === undefined ? [] : [{ folder, kind }];
        }),
        ...(fallback === null ? [] : [{ folder: fallback, kind: null }]),
      ]),
    });
  }

  private async firstUnreachable(
    chosen: readonly UnreachableFolder[],
  ): Promise<UnreachableFolder | null> {
    const reached = await Promise.all(
      chosen.map((each) => this.deps.writer.reachable(each.folder)),
    );
    return chosen.find((_, at) => !reached[at]) ?? null;
  }
}
