import type { MailProviderError } from "@pochimail/actions/ports/mail-commands";
import type { AsyncResult, CancelSignal } from "@pochimail/kernel/common";
import { ProviderFailed } from "@pochimail/kernel/errors";
import { err, ok } from "@pochimail/kernel/result";
import { senderDisplay } from "@pochimail/mailbox/policies/sender-display";
import type { DisplayFields } from "@pochimail/mailbox/ports/display-fields-reader";
import { bodySchema, GRAPH_BASE, meSchema, senderSchema, webLinkSchema } from "./api.ts";
import type { GraphClient } from "./client.ts";

export class GraphDisplay {
  constructor(private readonly client: GraphClient) {}

  async address(signal: CancelSignal): AsyncResult<string, MailProviderError> {
    const reply = await this.client.get({
      url: `${GRAPH_BASE}?$select=mail,userPrincipalName`,
      signal,
    });
    if (!reply.ok) return reply;
    const me = meSchema.safeParse(reply.value.json);
    return me.success
      ? ok(me.data.mail ?? me.data.userPrincipalName)
      : err(new ProviderFailed("Unexpected Graph user"));
  }

  async body(id: string, signal: CancelSignal): AsyncResult<string, MailProviderError> {
    const reply = await this.client.get({
      url: `${GRAPH_BASE}/messages/${encodeURIComponent(id)}?$select=body`,
      prefer: 'outlook.body-content-type="text"',
      signal,
    });
    if (!reply.ok) return reply;
    if (reply.value.status === 404) return err(new ProviderFailed("Message no longer exists"));
    const message = bodySchema.safeParse(reply.value.json);
    return message.success
      ? ok(message.data.body.content)
      : err(new ProviderFailed("Message has no text"));
  }

  /** The page that shows a message in Outlook on the web, as Microsoft gives it. */
  async webLink(id: string, signal: CancelSignal): AsyncResult<string, MailProviderError> {
    const reply = await this.client.get({
      url: `${GRAPH_BASE}/messages/${encodeURIComponent(id)}?$select=webLink`,
      signal,
    });
    if (!reply.ok) return reply;
    const message = webLinkSchema.safeParse(reply.value.json);
    return message.success
      ? ok(message.data.webLink)
      : err(new ProviderFailed("Message has no web link"));
  }

  async fields(
    ids: readonly string[],
    signal: CancelSignal,
  ): AsyncResult<readonly DisplayFields[], MailProviderError> {
    const replies = await this.client.perMessage(ids, "?$select=id,from", signal);
    const out: DisplayFields[] = [];
    for (const reply of replies) {
      if (!reply.ok) return reply;
      if (reply.value.status === 404) continue;
      const message = senderSchema.safeParse(reply.value.json);
      if (!message.success) continue;
      const from = message.data.from?.emailAddress;
      out.push({
        id: message.data.id as DisplayFields["id"],
        ...senderDisplay(from?.name?.trim() ?? "", from?.address ?? ""),
      });
    }
    return ok(out);
  }
}
