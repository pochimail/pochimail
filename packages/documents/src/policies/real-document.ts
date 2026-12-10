import type { AttachmentInfo } from "../model/attachment-info.ts";

const MIN_IMAGE_BYTES = 20_000;

export function isRealDocument(attachment: AttachmentInfo): boolean {
  if (attachment.inline || attachment.sizeBytes === 0) return false;
  return !(attachment.mimeType.startsWith("image/") && attachment.sizeBytes < MIN_IMAGE_BYTES);
}
