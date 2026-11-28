import type { AsyncResult, CancelSignal } from "@pochimail/kernel/common";
import type { Cancelled, ProviderError } from "@pochimail/kernel/errors";
import type { AccountId } from "@pochimail/kernel/ids";
import type { AttachmentInfo } from "../model/attachment-info.ts";

export type AttachmentSourceError = ProviderError | Cancelled;

/** Attachments read live from the provider, in memory only (ADR 0014). */
export interface AttachmentSource {
  /** The attachments of the given messages; a message that no longer exists has none. */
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
