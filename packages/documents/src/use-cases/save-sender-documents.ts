import type { AsyncResult, CancelSignal } from "@pochimail/kernel/common";
import { Cancelled, type InvalidStateError, type StorageError } from "@pochimail/kernel/errors";
import type { AccountId, WorkspaceId } from "@pochimail/kernel/ids";
import { err, ok } from "@pochimail/kernel/result";
import { isRealDocument } from "../policies/real-document.ts";
import type { AttachmentSource } from "../ports/attachment-source.ts";
import type { DocumentIndex } from "../ports/document-index.ts";
import type { SaveDocuments, SaveOutcome } from "./save-documents.ts";

/** The most messages of one sender saved in one go. */
export const SENDER_SAVE_LIMIT = 2000;

export interface SenderRef {
  readonly accountId: AccountId;
  readonly senderHash: string;
}

/** Saves every real document of the chosen senders: their messages from the store, the attachments read live. */
export class SaveSenderDocuments {
  constructor(
    private readonly deps: {
      readonly index: DocumentIndex;
      readonly source: AttachmentSource;
      readonly save: SaveDocuments;
    },
  ) {}

  async execute(
    ws: WorkspaceId,
    senders: readonly SenderRef[],
    signal: CancelSignal,
  ): AsyncResult<SaveOutcome, StorageError | Cancelled | InvalidStateError> {
    const total = { saved: 0, alreadySaved: 0, failed: 0 };
    for (const sender of senders) {
      const ids = await this.deps.index.messageIdsOfSender(
        ws,
        sender.accountId,
        sender.senderHash,
        SENDER_SAVE_LIMIT,
      );
      if (!ids.ok) return ids;
      const listed = await this.deps.source.list(sender.accountId, ids.value, signal);
      if (!listed.ok) {
        if (listed.error instanceof Cancelled) return err(listed.error);
        total.failed += ids.value.length;
        continue;
      }
      const outcome = await this.deps.save.saveListed(
        ws,
        sender.accountId,
        listed.value.filter(isRealDocument),
        signal,
      );
      if (!outcome.ok) return outcome;
      total.saved += outcome.value.saved;
      total.alreadySaved += outcome.value.alreadySaved;
      total.failed += outcome.value.failed;
    }
    return ok(total);
  }
}
