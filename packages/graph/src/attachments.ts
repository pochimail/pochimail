import type { MailProviderError } from "@pochimail/actions/ports/mail-commands";
import type { AttachmentInfo } from "@pochimail/documents/model/attachment-info";
import type { AsyncResult, CancelSignal } from "@pochimail/kernel/common";
import { ProviderFailed } from "@pochimail/kernel/errors";
import { err, ok } from "@pochimail/kernel/result";
import {
  attachmentContentSchema,
  attachmentListSchema,
  GRAPH_BASE,
  type GraphAttachment,
} from "./api.ts";
import type { GraphClient } from "./client.ts";
import { linkSchema } from "./cursor.ts";

// Without this, Graph sends every file's bytes with the list.
const LIST_QUERY = "/attachments?$select=name,contentType,size,isInline";
// Attached items (mail, events) and cloud links are not files.
const FILE = "#microsoft.graph.fileAttachment";

type ListReply = Awaited<ReturnType<GraphClient["perMessage"]>>[number];

/** Null where the entry is not a file. */
function toInfo(messageId: string, entry: GraphAttachment): AttachmentInfo | null {
  if (entry["@odata.type"] !== FILE || !entry.name) return null;
  const mimeType = entry.contentType ?? "application/octet-stream";
  return {
    messageId,
    partId: entry.id,
    name: entry.name,
    mimeType,
    sizeBytes: entry.size,
    // As for Gmail, only a picture shown in the text is not a file.
    inline: entry.isInline && mimeType.toLowerCase().startsWith("image/"),
  };
}

export class GraphAttachments {
  constructor(private readonly client: GraphClient) {}

  async list(
    messageIds: readonly string[],
    signal: CancelSignal,
  ): AsyncResult<readonly AttachmentInfo[], MailProviderError> {
    const firstPages = await this.client.perMessage(messageIds, LIST_QUERY, signal);
    const out: AttachmentInfo[] = [];
    for (const [i, first] of firstPages.entries()) {
      const entries = await this.entries(first, signal);
      if (!entries.ok) return entries;
      const messageId = messageIds[i] as string;
      out.push(...entries.value.flatMap((entry) => toInfo(messageId, entry) ?? []));
    }
    return ok(out);
  }

  /** Every page of one message's list; none when the message is gone. */
  private async entries(
    first: ListReply,
    signal: CancelSignal,
  ): AsyncResult<readonly GraphAttachment[], MailProviderError> {
    const out: GraphAttachment[] = [];
    let reply = first;
    for (;;) {
      if (!reply.ok) return reply;
      if (reply.value.status === 404) return ok(out);
      const page = attachmentListSchema.safeParse(reply.value.json);
      if (!page.success) return err(new ProviderFailed("Unexpected Graph attachment list"));
      out.push(...page.data.value);
      const next = page.data["@odata.nextLink"];
      if (next === undefined) return ok(out);
      if (!linkSchema.safeParse(next).success)
        return err(new ProviderFailed("Unexpected Graph attachment link"));
      reply = await this.client.get({ url: next, signal });
    }
  }

  async download(
    messageId: string,
    partId: string,
    signal: CancelSignal,
  ): AsyncResult<Uint8Array, MailProviderError> {
    const reply = await this.client.get({
      url: `${GRAPH_BASE}/messages/${encodeURIComponent(messageId)}/attachments/${encodeURIComponent(partId)}`,
      signal,
    });
    if (!reply.ok) return reply;
    if (reply.value.status === 404) return err(new ProviderFailed("Attachment no longer exists"));
    const file = attachmentContentSchema.safeParse(reply.value.json);
    return file.success
      ? ok(new Uint8Array(Buffer.from(file.data.contentBytes, "base64")))
      : err(new ProviderFailed("Attachment has no content"));
  }
}
