import type { AsyncResult, CancelSignal } from "@pochimail/kernel/common";
import type { Cancelled, ProviderError } from "@pochimail/kernel/errors";
import type { AccountId } from "@pochimail/kernel/ids";
import type { AttachmentInfo } from "../model/attachment-info.ts";

export type AttachmentSourceError = ProviderError | Cancelled;

export interface AttachmentSource {
  list(
    accountId: AccountId,
    messageIds: readonly string[],
    signal: CancelSignal,
  ): AsyncResult<readonly AttachmentInfo[], AttachmentSourceError>;
  download(
    accountId: AccountId,
    messageId: string,
    partId: string,
    signal: CancelSignal,
  ): AsyncResult<Uint8Array, AttachmentSourceError>;
}

export interface AccountAttachments {
  listAttachments(
    messageIds: readonly string[],
    signal: CancelSignal,
  ): AsyncResult<readonly AttachmentInfo[], AttachmentSourceError>;
  downloadAttachment(
    messageId: string,
    partId: string,
    signal: CancelSignal,
  ): AsyncResult<Uint8Array, AttachmentSourceError>;
}
