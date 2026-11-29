import type { AttachmentInfo } from "@pochimail/documents/model/attachment-info";
import type { AttachmentSourceError } from "@pochimail/documents/ports/attachment-source";
import type { AsyncResult, CancelSignal } from "@pochimail/kernel/common";
import { ProviderFailed } from "@pochimail/kernel/errors";
import { err, ok } from "@pochimail/kernel/result";
import { GMAIL_QUOTA_UNITS } from "@pochimail/net/egress/rate-limit";
import {
  attachmentDataSchema,
  attachmentMessageSchema,
  EXTRA_QUOTA_UNITS,
  type GmailAttachmentPart,
} from "./api.ts";
import type { GmailClient } from "./client.ts";
import { inChunks, LIVE_READS_AT_ONCE } from "./in-chunks.ts";

const PART = "partId,mimeType,filename,headers(name,value),body(attachmentId,size)";
// Gmail cannot select a recursive tree: ask for the part levels real mail uses (mixed > related > alternative > file).
const nest = (depth: number): string =>
  depth === 0 ? `parts(${PART})` : `parts(${PART},${nest(depth - 1)})`;
const FIELDS = `id,payload(${PART},${nest(3)})`;

const header = (part: GmailAttachmentPart, name: string): string | undefined =>
  part.headers.find((h) => h.name.toLowerCase() === name)?.value;

/** An image the body shows in place (a logo, a signature), as opposed to a file attached to the message. */
const isInlineImage = (part: GmailAttachmentPart): boolean =>
  part.mimeType.toLowerCase().startsWith("image/") &&
  (header(part, "content-id") !== undefined ||
    (header(part, "content-disposition") ?? "").toLowerCase().startsWith("inline"));

function files(part: GmailAttachmentPart): GmailAttachmentPart[] {
  const own = part.filename !== "" && (part.body.attachmentId !== undefined || part.body.size > 0);
  return [...(own ? [part] : []), ...part.parts.flatMap(files)];
}

/** A message's attachments and their bytes, live and in memory only (ADR 0010, 0014). `gmail.readonly` is enough. */
export class GmailAttachments {
  constructor(private readonly client: GmailClient) {}

  async list(
    messageIds: readonly string[],
    signal: CancelSignal,
  ): AsyncResult<readonly AttachmentInfo[], AttachmentSourceError> {
    const read = await inChunks(messageIds, LIVE_READS_AT_ONCE, async (messageId) => ({
      messageId,
      parts: await this.parts(messageId, signal),
    }));
    const out: AttachmentInfo[] = [];
    for (const { messageId, parts } of read) {
      if (!parts.ok) return parts;
      for (const part of parts.value)
        out.push({
          messageId,
          partId: part.partId,
          name: part.filename,
          mimeType: part.mimeType,
          sizeBytes: part.body.size,
          inline: isInlineImage(part),
        });
    }
    return ok(out);
  }

  async download(
    messageId: string,
    partId: string,
    signal: CancelSignal,
  ): AsyncResult<Uint8Array, AttachmentSourceError> {
    const parts = await this.parts(messageId, signal);
    if (!parts.ok) return parts;
    const part = parts.value.find((p) => p.partId === partId);
    if (part === undefined) return err(new ProviderFailed("Attachment no longer exists"));
    // Gmail's attachment ids change between reads, so the id is taken from this read, not remembered.
    if (part.body.attachmentId === undefined)
      return part.body.data === undefined
        ? err(new ProviderFailed("Attachment has no content"))
        : ok(new Uint8Array(Buffer.from(part.body.data, "base64url")));
    const reply = await this.client.call({
      path: `messages/${encodeURIComponent(messageId)}/attachments/${encodeURIComponent(part.body.attachmentId)}`,
      cost: EXTRA_QUOTA_UNITS.attachment,
      signal,
    });
    if (!reply.ok) return reply;
    const parsed = attachmentDataSchema.safeParse(reply.value.json);
    if (!parsed.success) return err(new ProviderFailed("Attachment could not be read"));
    return ok(new Uint8Array(Buffer.from(parsed.data.data, "base64url")));
  }

  private async parts(
    messageId: string,
    signal: CancelSignal,
  ): AsyncResult<GmailAttachmentPart[], AttachmentSourceError> {
    const reply = await this.client.call({
      path: `messages/${encodeURIComponent(messageId)}`,
      query: { format: "full", fields: FIELDS },
      cost: GMAIL_QUOTA_UNITS.messagesGet,
      signal,
    });
    if (!reply.ok) return reply;
    // A message that no longer exists has no attachments.
    if (reply.value.status === 404) return ok([]);
    const parsed = attachmentMessageSchema.safeParse(reply.value.json);
    return parsed.success
      ? ok(files(parsed.data.payload))
      : err(new ProviderFailed("Message could not be read"));
  }
}
