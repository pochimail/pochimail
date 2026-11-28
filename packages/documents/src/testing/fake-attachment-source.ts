import { Cancelled, type ProviderError, ProviderFailed } from "@pochimail/kernel/errors";
import { err, ok } from "@pochimail/kernel/result";
import { createFaults, type Faults } from "@pochimail/kernel/testing/faults";
import type { AttachmentInfo } from "../model/attachment-info.ts";
import type { AttachmentSource } from "../ports/attachment-source.ts";

export interface FakeAttachmentSource extends AttachmentSource {
  readonly faults: Faults<ProviderError>;
  /** Puts an attachment on a message; `bytes` is what a download returns. */
  attach(attachment: AttachmentInfo, bytes: Uint8Array): void;
}

export function createFakeAttachmentSource(): FakeAttachmentSource {
  const attachments: { info: AttachmentInfo; bytes: Uint8Array }[] = [];
  const faults = createFaults<ProviderError>();
  return {
    faults,
    attach: (info, bytes) => void attachments.push({ info, bytes: bytes.slice() }),
    async list(_account, messageIds, signal) {
      if (signal.aborted) return err(new Cancelled());
      const failure = faults.take();
      if (failure) return err(failure);
      return ok(attachments.map((a) => a.info).filter((i) => messageIds.includes(i.messageId)));
    },
    async download(_account, messageId, partId, signal) {
      if (signal.aborted) return err(new Cancelled());
      const failure = faults.take();
      if (failure) return err(failure);
      const found = attachments.find(
        (a) => a.info.messageId === messageId && a.info.partId === partId,
      );
      return found ? ok(found.bytes.slice()) : err(new ProviderFailed("Attachment not found"));
    },
  };
}
