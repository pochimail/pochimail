import type { MailProviderError } from "@pochimail/actions/ports/mail-commands";
import type { AsyncResult, CancelSignal } from "@pochimail/kernel/common";
import { ProviderFailed } from "@pochimail/kernel/errors";
import { err, ok } from "@pochimail/kernel/result";
import { GMAIL_QUOTA_UNITS } from "@pochimail/net/egress/rate-limit";
import { displaySchema, fullMessageSchema, type GmailPart } from "./api.ts";
import type { GmailClient } from "./client.ts";
import { inChunks, LIVE_READS_AT_ONCE } from "./in-chunks.ts";
import { senderDomain, senderName } from "./sender-name.ts";

/** What a screen shows of a message: who sent it, never what it says. Fetched live by id and never stored (ADR 0014). */
export interface DisplayFields {
  readonly id: string;
  readonly sender: string;
  /** The sender's registrable domain, for grouping. */
  readonly domain: string;
}

const DISPLAY_FIELDS = "id,payload/headers";

function decode(data: string): string {
  return Buffer.from(data, "base64url").toString("utf8");
}

/** The first text/plain part, else the first text/html part with its tags dropped. */
function textOf(part: GmailPart): string | null {
  const parts: GmailPart[] = [part];
  const queue = [...parts];
  let html: string | null = null;
  for (let next = queue.shift(); next !== undefined; next = queue.shift()) {
    queue.push(...next.parts);
    const data = next.body.data;
    if (data === undefined) continue;
    if (next.mimeType === "text/plain") return decode(data);
    if (next.mimeType === "text/html" && html === null) html = decode(data).replace(/<[^>]*>/g, "");
  }
  return html;
}

/** Live reads for display: a message body, and who sent a message by id. */
export class GmailDisplay {
  constructor(private readonly client: GmailClient) {}

  async body(id: string, signal: CancelSignal): AsyncResult<string, MailProviderError> {
    const reply = await this.client.call({
      path: `messages/${encodeURIComponent(id)}`,
      query: { format: "full" },
      cost: GMAIL_QUOTA_UNITS.messagesGet,
      signal,
    });
    if (!reply.ok) return reply;
    if (reply.value.status === 404) return err(new ProviderFailed("Message no longer exists"));
    const parsed = fullMessageSchema.safeParse(reply.value.json);
    const text = parsed.success ? textOf(parsed.data.payload) : null;
    return text === null ? err(new ProviderFailed("Message has no text")) : ok(text);
  }

  /** Who sent each message, a few messages at a time; a message that no longer exists is left out. */
  async fields(
    ids: readonly string[],
    signal: CancelSignal,
  ): AsyncResult<readonly DisplayFields[], MailProviderError> {
    const replies = await inChunks(ids, LIVE_READS_AT_ONCE, (id) =>
      this.client.call({
        path: `messages/${encodeURIComponent(id)}`,
        query: { format: "metadata", metadataHeaders: ["From"], fields: DISPLAY_FIELDS },
        cost: GMAIL_QUOTA_UNITS.messagesGet,
        signal,
      }),
    );
    const out: DisplayFields[] = [];
    for (const reply of replies) {
      if (!reply.ok) return reply;
      if (reply.value.status === 404) continue;
      const parsed = displaySchema.safeParse(reply.value.json);
      if (!parsed.success) continue;
      const from = parsed.data.payload.headers.find((h) => h.name.toLowerCase() === "from");
      out.push({
        id: parsed.data.id,
        sender: senderName(from?.value ?? ""),
        domain: senderDomain(from?.value ?? ""),
      });
    }
    return ok(out);
  }
}
