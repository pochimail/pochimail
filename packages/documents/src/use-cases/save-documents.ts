import type { Clock } from "@pochimail/kernel/clock";
import type { AsyncResult, CancelSignal } from "@pochimail/kernel/common";
import { Cancelled, type StorageError } from "@pochimail/kernel/errors";
import type { AccountId, MessageId, WorkspaceId } from "@pochimail/kernel/ids";
import { err, ok } from "@pochimail/kernel/result";
import type { AttachmentInfo } from "../model/attachment-info.ts";
import type { DocumentKind } from "../model/document-kind.ts";
import type { DocumentLayout } from "../model/layout.ts";
import { parseDocumentId } from "../model/saved-document.ts";
import type { Destinations } from "../policies/destination.ts";
import { baseKindOf, extensionOf, kindOf } from "../policies/document-kind.ts";
import { placementOf } from "../policies/placement.ts";
import type { AttachmentCatalog } from "../ports/attachment-catalog.ts";
import type { AttachmentSource } from "../ports/attachment-source.ts";
import type { FolderWriter } from "../ports/folder-writer.ts";
import type { Organization } from "../ports/organization.ts";
import type { SavedDocumentStore } from "../ports/saved-document-store.ts";
import type { ResolveDestinations } from "./resolve-destinations.ts";

export interface SaveRequestItem {
  readonly accountId: AccountId;
  readonly id: string;
}

export interface SaveOutcome {
  readonly saved: number;
  readonly alreadySaved: number;
  readonly failed: number;
}

type One = "saved" | "already-saved" | "failed";

const hex = async (bytes: Uint8Array): Promise<string> =>
  [...new Uint8Array(await crypto.subtle.digest("SHA-256", new Uint8Array(bytes)))]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");

/**
 * Writes the chosen attachments into the folder of their kind (else the default folder). The same content is
 * written once, whichever message or account it comes from; a file that cannot be written, or whose kind has no
 * folder, is counted as failed and recorded nowhere.
 */
export class SaveDocuments {
  constructor(
    private readonly deps: {
      readonly source: AttachmentSource;
      readonly store: SavedDocumentStore;
      readonly catalog: Pick<AttachmentCatalog, "factsOf" | "setHash">;
      readonly organization: Organization;
      readonly writer: FolderWriter;
      readonly destinations: Pick<ResolveDestinations, "execute">;
      readonly clock: Clock;
    },
  ) {}

  async execute(
    ws: WorkspaceId,
    items: readonly SaveRequestItem[],
    signal: CancelSignal,
  ): AsyncResult<SaveOutcome, StorageError | Cancelled> {
    const destinations = await this.deps.destinations.execute(ws);
    if (!destinations.ok) return destinations;
    const layout = await this.deps.organization.layout(ws);
    const counts: Record<One, number> = { saved: 0, "already-saved": 0, failed: 0 };
    const groups = byMessage(items);
    // An id that cannot be read is a failure too.
    counts.failed += items.length - groups.reduce((total, group) => total + group[2].length, 0);
    for (const [accountId, messageId, partIds] of groups) {
      if (signal.aborted) return err(new Cancelled());
      const attachments = await this.deps.source.list(accountId, [messageId], signal);
      if (!attachments.ok && attachments.error instanceof Cancelled) return err(attachments.error);
      const found = attachments.ok ? attachments.value : [];
      for (const partId of partIds) {
        const info = found.find((a) => a.partId === partId);
        const outcome =
          info === undefined
            ? "failed"
            : await this.saveOne(
                ws,
                accountId,
                info,
                { destinations: destinations.value, layout },
                signal,
              );
        counts[outcome] += 1;
      }
    }
    if (signal.aborted) return err(new Cancelled());
    return ok({
      saved: counts.saved,
      alreadySaved: counts["already-saved"],
      failed: counts.failed,
    });
  }

  private async saveOne(
    ws: WorkspaceId,
    accountId: AccountId,
    info: AttachmentInfo,
    rules: { readonly destinations: Destinations; readonly layout: DocumentLayout },
    signal: CancelSignal,
  ): Promise<One> {
    const { source, store, writer, catalog, clock } = this.deps;
    const extension = extensionOf(info.name);
    const kind = kindOf(baseKindOf(info.mimeType, extension), info.name);
    const destination = rules.destinations.of[kind];
    if (destination === null) return "failed";
    const bytes = await source.download(accountId, info.messageId, info.partId, signal);
    if (!bytes.ok) return "failed";
    const sha256 = await hex(bytes.value);
    const hashed = await catalog.setHash(ws, accountId, info.messageId, info.partId, sha256);
    if (!hashed.ok) return "failed";
    const existing = await store.findByHash(ws, sha256);
    if (!existing.ok) return "failed";
    let path = existing.value?.path ?? null;
    if (existing.value === null) {
      const layout = destination.own ? { ...rules.layout, byKind: false } : rules.layout;
      const placed = await this.placement(ws, accountId, info, { kind, extension, layout });
      const written = await writer.write(
        destination.folder,
        placed.segments,
        placed.fileName,
        bytes.value,
      );
      if (!written.ok) return "failed";
      path = written.value;
    }
    const recorded = await store.add({
      schemaVersion: 1,
      workspaceId: ws,
      accountId,
      messageId: info.messageId as MessageId,
      partId: info.partId,
      sha256,
      destination: existing.value?.destination ?? destination.folder,
      path,
      tidyRun: null,
      savedAt: clock.now().toISOString(),
    });
    if (!recorded.ok) return "failed";
    return existing.value === null ? "saved" : "already-saved";
  }

  /** The folders and the generated name of one attachment, from what is stored about it. */
  private async placement(
    ws: WorkspaceId,
    accountId: AccountId,
    info: AttachmentInfo,
    how: {
      readonly kind: DocumentKind;
      readonly extension: string;
      readonly layout: DocumentLayout;
    },
  ) {
    const facts = await this.deps.catalog.factsOf(ws, accountId, info.messageId, info.partId);
    const known = facts.ok ? facts.value : null;
    return placementOf({
      layout: how.layout,
      kind: how.kind,
      domain: known?.domain ?? null,
      receivedAt: known?.receivedAt ?? this.deps.clock.now().toISOString(),
      extension: how.extension,
      accountFolder: await this.deps.organization.accountFolder(accountId),
    });
  }
}

/** The items grouped by message, so a message's attachments are listed once. Unreadable ids are left out. */
function byMessage(items: readonly SaveRequestItem[]): [AccountId, string, string[]][] {
  const groups = new Map<string, [AccountId, string, string[]]>();
  for (const item of items) {
    const parsed = parseDocumentId(item.id);
    if (parsed === null) continue;
    const key = `${item.accountId}\0${parsed.messageId}`;
    const group = groups.get(key) ?? [item.accountId, parsed.messageId, []];
    group[2].push(parsed.partId);
    groups.set(key, group);
  }
  return [...groups.values()];
}
