import type { MailProviderError } from "@pochimail/actions/ports/mail-commands";
import type { AsyncResult, CancelSignal } from "@pochimail/kernel/common";
import { ProviderFailed } from "@pochimail/kernel/errors";
import { err, ok, type Result } from "@pochimail/kernel/result";
import type { OneClickError, OneClickHeaders } from "@pochimail/net/egress/one-click-unsubscribe";
import { GMAIL_QUOTA_UNITS } from "@pochimail/net/egress/rate-limit";
import { displaySchema } from "./api.ts";
import type { GmailClient } from "./client.ts";

/** The dedicated one-click path of `net`, as the commands use it. */
export type OneClickSender = (headers: OneClickHeaders) => Promise<Result<void, OneClickError>>;

const NAMES = ["List-Unsubscribe", "List-Unsubscribe-Post"];

/** A message's unsubscribe headers, read live and held in memory only: they are never stored (ADR 0014). */
export async function readUnsubscribeHeaders(
  client: GmailClient,
  id: string,
  signal: CancelSignal,
): AsyncResult<OneClickHeaders, MailProviderError> {
  const reply = await client.call({
    path: `messages/${encodeURIComponent(id)}`,
    query: { format: "metadata", metadataHeaders: NAMES, fields: "id,payload/headers" },
    cost: GMAIL_QUOTA_UNITS.messagesGet,
    signal,
  });
  if (!reply.ok) return reply;
  if (reply.value.status === 404) return err(new ProviderFailed("Message no longer exists"));
  const parsed = displaySchema.safeParse(reply.value.json);
  if (!parsed.success) return err(new ProviderFailed("Unexpected Gmail message"));
  const header = (name: string) =>
    parsed.data.payload.headers.find((h) => h.name.toLowerCase() === name.toLowerCase())?.value;
  const target = header("List-Unsubscribe");
  if (target === undefined) return err(new ProviderFailed("The message has no unsubscribe header"));
  return ok({ listUnsubscribe: target, listUnsubscribePost: header("List-Unsubscribe-Post") });
}
