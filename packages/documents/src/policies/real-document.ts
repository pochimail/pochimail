import type { AttachmentInfo } from "../model/attachment-info.ts";

/** Smaller images are logos and tracking pixels, not photos or scans. */
const MIN_IMAGE_BYTES = 20_000;

/** A file someone would keep: not an inline image, not an empty part, not a small image. */
export function isRealDocument(attachment: AttachmentInfo): boolean {
  if (attachment.inline || attachment.sizeBytes === 0) return false;
  return !(attachment.mimeType.startsWith("image/") && attachment.sizeBytes < MIN_IMAGE_BYTES);
}
