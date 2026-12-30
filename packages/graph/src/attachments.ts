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

const isInlinePicture = (entry: GraphAttachment): boolean =>
  // As for Gmail, only a picture shown in the text is not a file.
  entry.isInline && (entry.contentType ?? "").toLowerCase().startsWith("image/");

/** Null where the entry is not a file. */
function toInfo(messageId: string, entry: GraphAttachment): AttachmentInfo | null {
  if (entry["@odata.type"] !== FILE || !entry.name) return null;
  return {
    messageId,
    partId: entry.id,
    name: entry.name,
    mimeType: entry.contentType ?? "application/octet-stream",
    sizeBytes: entry.size,
    inline: isInlinePicture(entry),
  };
}

export class GraphAttachments {
  constructor(private readonly client: GraphClient) {}

  async list(
    messageIds: readonly string[],
    signal: CancelSignal,
  ): AsyncResult<readonly AttachmentInfo[], MailProviderError> {
    const read = await this.read(messageIds, signal);
    if (!read.ok) return read;
    return ok(
      read.value.flatMap(({ messageId, entries }) =>
        entries.flatMap((entry) => toInfo(messageId, entry) ?? []),
      ),
    );
  }

  /** How many files each message has; none where it holds something that is not one. */
  async countFiles(
    messageIds: readonly string[],
    signal: CancelSignal,
  ): AsyncResult<ReadonlyMap<string, number>, MailProviderError> {
    const read = await this.read(messageIds, signal);
    if (!read.ok) return read;
    const counts = new Map<string, number>();
    for (const { messageId, entries } of read.value) {
      const attached = entries.filter((entry) => !isInlinePicture(entry));
      if (attached.every((entry) => toInfo(messageId, entry) !== null))
        counts.set(messageId, attached.length);
    }
    return ok(counts);
  }

  private async read(
    messageIds: readonly string[],
    signal: CancelSignal,
  ): AsyncResult<
    readonly { messageId: string; entries: readonly GraphAttachment[] }[],
    MailProviderError
  > {
    const firstPages = await this.client.perMessage(messageIds, LIST_QUERY, signal);
    const out: { messageId: string; entries: readonly GraphAttachment[] }[] = [];
    for (const [i, first] of firstPages.entries()) {
      const entries = await this.entries(first, signal);
      if (!entries.ok) return entries;
      out.push({ messageId: messageIds[i] as string, entries: entries.value });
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
