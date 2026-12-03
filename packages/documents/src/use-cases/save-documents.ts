import type { Clock } from "@pochimail/kernel/clock";
import type { AsyncResult, CancelSignal } from "@pochimail/kernel/common";
import { Cancelled, InvalidStateError, type StorageError } from "@pochimail/kernel/errors";
import type { AccountId, MessageId, WorkspaceId } from "@pochimail/kernel/ids";
import { err, ok, type Result } from "@pochimail/kernel/result";
import type { AttachmentInfo } from "../model/attachment-info.ts";
import type { DocumentLayout } from "../model/layout.ts";
import { parseDocumentId } from "../model/saved-document.ts";
import { baseKindOf, extensionOf, kindOf } from "../policies/document-kind.ts";
import { placementOf } from "../policies/placement.ts";
import type { AttachmentCatalog } from "../ports/attachment-catalog.ts";
import type { AttachmentSource } from "../ports/attachment-source.ts";
import type { FolderWriter } from "../ports/folder-writer.ts";
import type { SavedDocumentStore } from "../ports/saved-document-store.ts";
import type { FolderChoice } from "./folder-choice.ts";

export interface SaveRequestItem {
  readonly accountId: AccountId;
  readonly id: string;
}

export interface SaveOutcome {
  readonly saved: number;
  readonly alreadySaved: number;
  readonly failed: number;
}

/** Where files go: the layout the person chose, and a folder name for an account. */
export interface Organization {
  layout(ws: WorkspaceId): Promise<DocumentLayout>;
  accountFolder(accountId: AccountId): Promise<string>;
}

interface Target {
  readonly folder: string;
  readonly layout: DocumentLayout;
}

type One = "saved" | "already-saved" | "failed";

const hex = async (bytes: Uint8Array): Promise<string> =>
  [...new Uint8Array(await crypto.subtle.digest("SHA-256", new Uint8Array(bytes)))]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");

/**
 * Writes the chosen attachments into the person's folder. The same content is written once, whichever message
 * or account it comes from; a file that cannot be written is counted as failed and recorded nowhere.
 */
export class SaveDocuments {
  constructor(
    private readonly deps: {
      readonly source: AttachmentSource;
      readonly store: SavedDocumentStore;
      readonly catalog: Pick<AttachmentCatalog, "factsOf" | "setHash">;
      readonly organization: Organization;
      readonly writer: FolderWriter;
      readonly folder: FolderChoice;
      readonly clock: Clock;
    },
  ) {}

  async execute(
    ws: WorkspaceId,
    items: readonly SaveRequestItem[],
    signal: CancelSignal,
  ): AsyncResult<SaveOutcome, StorageError | Cancelled | InvalidStateError> {
    const folder = await this.deps.folder.current(ws);
    if (!folder.ok) return folder;
    if (folder.value === null) return err(new InvalidStateError("No folder chosen"));
    const target = { folder: folder.value, layout: await this.deps.organization.layout(ws) };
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
        counts[await this.saveFound(ws, accountId, info, target, signal)] += 1;
      }
    }
    return this.outcome(counts, signal);
  }

  /** Saves attachments that were just listed, so the provider is not asked about them a second time. */
  async saveListed(
    ws: WorkspaceId,
    accountId: AccountId,
    attachments: readonly AttachmentInfo[],
    signal: CancelSignal,
  ): AsyncResult<SaveOutcome, StorageError | Cancelled | InvalidStateError> {
    const folder = await this.deps.folder.current(ws);
    if (!folder.ok) return folder;
    if (folder.value === null) return err(new InvalidStateError("No folder chosen"));
    const target = { folder: folder.value, layout: await this.deps.organization.layout(ws) };
    const counts: Record<One, number> = { saved: 0, "already-saved": 0, failed: 0 };
    for (const info of attachments) {
      if (signal.aborted) return err(new Cancelled());
      counts[await this.saveOne(ws, accountId, info, target, signal)] += 1;
    }
    return this.outcome(counts, signal);
  }

  private outcome(
    counts: Record<One, number>,
    signal: CancelSignal,
  ): Result<SaveOutcome, Cancelled> {
    if (signal.aborted) return err(new Cancelled());
    return ok({
      saved: counts.saved,
      alreadySaved: counts["already-saved"],
      failed: counts.failed,
    });
  }

  private async saveFound(
    ws: WorkspaceId,
    accountId: AccountId,
    info: AttachmentInfo | undefined,
    target: Target,
    signal: CancelSignal,
  ): Promise<One> {
    return info === undefined ? "failed" : this.saveOne(ws, accountId, info, target, signal);
  }

  private async saveOne(
    ws: WorkspaceId,
    accountId: AccountId,
    info: AttachmentInfo,
    target: Target,
    signal: CancelSignal,
  ): Promise<One> {
    const { source, store, writer, catalog, clock } = this.deps;
    const bytes = await source.download(accountId, info.messageId, info.partId, signal);
    if (!bytes.ok) return "failed";
    const sha256 = await hex(bytes.value);
    const hashed = await catalog.setHash(ws, accountId, info.messageId, info.partId, sha256);
    if (!hashed.ok) return "failed";
    const existing = await store.findByHash(ws, sha256);
    if (!existing.ok) return "failed";
    const destination = existing.value?.destination ?? target.folder;
    let path = existing.value?.path ?? null;
    if (existing.value === null) {
      const written = await writer.write(
        target.folder,
        ...(await this.placement(ws, accountId, info, target.layout)),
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
      destination,
      path,
      tidyRun: null,
      savedAt: clock.now().toISOString(),
    });
    if (!recorded.ok) return "failed";
    return existing.value === null ? "saved" : "already-saved";
  }

  /** The folders and the generated name of one attachment, from what is stored about it and its live name. */
  private async placement(
    ws: WorkspaceId,
    accountId: AccountId,
    info: AttachmentInfo,
    layout: DocumentLayout,
  ): Promise<[segments: string[], fileName: string]> {
    const facts = await this.deps.catalog.factsOf(ws, accountId, info.messageId, info.partId);
    const extension = extensionOf(info.name);
    const known = facts.ok ? facts.value : null;
    const placed = placementOf({
      layout,
      kind: kindOf(baseKindOf(info.mimeType, extension), info.name),
      domain: known?.domain ?? null,
      receivedAt: known?.receivedAt ?? this.deps.clock.now().toISOString(),
      extension,
      accountFolder: await this.deps.organization.accountFolder(accountId),
    });
    return [placed.segments, placed.fileName];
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
