import type { AsyncResult, CancelSignal } from "@pochimail/kernel/common";
import { Cancelled, type StorageError } from "@pochimail/kernel/errors";
import type { AccountId, WorkspaceId } from "@pochimail/kernel/ids";
import { err, ok } from "@pochimail/kernel/result";
import type { AttachmentRecord } from "../model/attachment-record.ts";
import { baseKindOf, extensionOf, kindOf } from "../policies/document-kind.ts";
import { isRealDocument } from "../policies/real-document.ts";
import type { AttachmentCatalog } from "../ports/attachment-catalog.ts";
import type { AttachmentSource } from "../ports/attachment-source.ts";

export const INDEX_BATCH = 25;

export interface IndexProgress {
  readonly indexed: number;
  readonly more: boolean;
}

export class IndexAttachments {
  constructor(
    private readonly deps: {
      readonly catalog: Pick<AttachmentCatalog, "unread" | "record">;
      readonly source: AttachmentSource;
    },
  ) {}

  async execute(
    ws: WorkspaceId,
    accountId: AccountId,
    signal: CancelSignal,
  ): AsyncResult<IndexProgress, StorageError | Cancelled> {
    const waiting = await this.deps.catalog.unread(ws, accountId, INDEX_BATCH);
    if (!waiting.ok) return waiting;
    if (waiting.value.length === 0) return ok({ indexed: 0, more: false });
    const listed = await this.deps.source.list(accountId, waiting.value, signal);
    if (!listed.ok) {
      return listed.error instanceof Cancelled
        ? err(listed.error)
        : ok({ indexed: 0, more: false });
    }
    const records: AttachmentRecord[] = listed.value.filter(isRealDocument).map((info) => {
      const extension = extensionOf(info.name);
      const kind = baseKindOf(info.mimeType, extension);
      return {
        accountId,
        messageId: info.messageId as AttachmentRecord["messageId"],
        partId: info.partId,
        kind,
        documentKind: kindOf(kind, info.name),
        mimeType: info.mimeType.slice(0, 255),
        sizeBytes: info.sizeBytes,
        extension,
      };
    });
    const recorded = await this.deps.catalog.record(ws, accountId, waiting.value, records);
    if (!recorded.ok) return recorded;
    return ok({ indexed: waiting.value.length, more: waiting.value.length === INDEX_BATCH });
  }
}
