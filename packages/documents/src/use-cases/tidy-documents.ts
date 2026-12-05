import type { AsyncResult, CancelSignal } from "@pochimail/kernel/common";
import { Cancelled, InvalidStateError, type StorageError } from "@pochimail/kernel/errors";
import type { MessageId, WorkspaceId } from "@pochimail/kernel/ids";
import { err, ok } from "@pochimail/kernel/result";
import type { DocumentLayout } from "../model/layout.ts";
import type { SavedDocument } from "../model/saved-document.ts";
import { baseKindOf, extensionOf, kindOf } from "../policies/document-kind.ts";
import { groupBy } from "../policies/group-by.ts";
import { placementOf } from "../policies/placement.ts";
import type { AttachmentCatalog } from "../ports/attachment-catalog.ts";
import type { FolderWriter } from "../ports/folder-writer.ts";
import type { Organization } from "../ports/organization.ts";
import type { SavedDocumentStore } from "../ports/saved-document-store.ts";
import type { ResolveDestinations } from "./resolve-destinations.ts";

export interface TidyOutcome {
  readonly moved: number;
  /** The messages whose saved documents moved: what the action log names. */
  readonly messageIds: readonly MessageId[];
}

/**
 * Moves the files Pochimail already saved, still loose in the chosen folder, into the organized structure. A file
 * is Pochimail's when its SHA-256 is one it recorded; every other file is left alone. Each move is recorded with
 * the run, so `UntidyDocuments` can reverse it.
 */
export class TidyDocuments {
  constructor(
    private readonly deps: {
      readonly store: SavedDocumentStore;
      readonly catalog: Pick<AttachmentCatalog, "factsOf">;
      readonly writer: FolderWriter;
      readonly destinations: Pick<ResolveDestinations, "execute">;
      readonly organization: Organization;
    },
  ) {}

  async execute(
    ws: WorkspaceId,
    run: string,
    signal: CancelSignal,
  ): AsyncResult<TidyOutcome, StorageError | Cancelled | InvalidStateError> {
    const { store, writer, organization } = this.deps;
    const destinations = await this.deps.destinations.execute(ws);
    if (!destinations.ok) return destinations;
    const folder = destinations.value.fallback;
    if (folder === null) return err(new InvalidStateError("No folder chosen"));
    const loose = await store.atRoot(ws, folder);
    const names = await writer.list(folder);
    if (!loose.ok) return loose;
    if (!names.ok) return names;
    const byHash = groupBy(loose.value, (d) => d.sha256);
    const layout = await organization.layout(ws);
    const messageIds: MessageId[] = [];
    let moved = 0;
    for (const name of names.value) {
      if (signal.aborted) return err(new Cancelled());
      const hash = await writer.sha256Of(folder, name);
      const group = hash.ok ? byHash.get(hash.value) : undefined;
      if (group === undefined) continue;
      const done = await this.moveGroup(ws, run, { folder, name, layout }, group);
      if (!done.ok) return done;
      if (done.value) {
        moved += 1;
        messageIds.push(...group.map((d) => d.messageId));
      }
    }
    return ok({ moved, messageIds });
  }

  /** Moves one loose file and records it for every saved document with its content; false when it could not move. */
  private async moveGroup(
    ws: WorkspaceId,
    run: string,
    file: { folder: string; name: string; layout: DocumentLayout },
    group: readonly SavedDocument[],
  ): AsyncResult<boolean, StorageError> {
    const first = group[0];
    if (first === undefined) return ok(false);
    const placed = await this.placementOf(ws, first, file.name, file.layout);
    const path = await this.deps.writer.move(
      file.folder,
      file.name,
      placed.segments,
      placed.fileName,
    );
    if (!path.ok) return ok(false);
    for (const document of group) {
      const recorded = await this.deps.store.relocate(ws, document, {
        path: path.value,
        tidyRun: run,
      });
      if (!recorded.ok) return recorded;
    }
    return ok(true);
  }

  private async placementOf(
    ws: WorkspaceId,
    document: SavedDocument,
    name: string,
    layout: DocumentLayout,
  ) {
    const facts = await this.deps.catalog.factsOf(
      ws,
      document.accountId,
      document.messageId,
      document.partId,
    );
    const known = facts.ok ? facts.value : null;
    const extension = extensionOf(name);
    return placementOf({
      layout,
      kind: kindOf(baseKindOf(known?.mimeType ?? "", extension), name),
      domain: known?.domain ?? null,
      receivedAt: known?.receivedAt ?? document.savedAt,
      extension,
      accountFolder: await this.deps.organization.accountFolder(document.accountId),
    });
  }
}
