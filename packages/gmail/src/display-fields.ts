import type { MailProviderError } from "@pochimail/actions/ports/mail-commands";
import type { AsyncResult, CancelSignal } from "@pochimail/kernel/common";
import { ok } from "@pochimail/kernel/result";
import { GMAIL_QUOTA_UNITS } from "@pochimail/net/egress/rate-limit";
import { displaySchema } from "./api.ts";
import type { GmailClient } from "./client.ts";
import { inChunks, LIVE_READS_AT_ONCE } from "./in-chunks.ts";
import { senderAccountMail, senderDomain, senderName } from "./sender-name.ts";

export interface DisplayFields {
  readonly id: string;
  readonly sender: string;
  readonly domain: string;
  readonly accountMail: boolean;
}

const DISPLAY_FIELDS = "id,payload/headers";

export class GmailDisplay {
  constructor(private readonly client: GmailClient) {}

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
        accountMail: senderAccountMail(from?.value ?? ""),
      });
    }
    return ok(out);
  }
}
