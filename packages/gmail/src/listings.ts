import type { MailProviderError } from "@pochimail/actions/ports/mail-commands";
import type { AsyncResult, CancelSignal } from "@pochimail/kernel/common";
import { ProviderFailed } from "@pochimail/kernel/errors";
import type { MessageId } from "@pochimail/kernel/ids";
import { err, ok } from "@pochimail/kernel/result";
import { messageIdSchema } from "@pochimail/kernel/schemas";
import type { FlaggedIds, MailboxStatePage } from "@pochimail/mailbox/ports/mail-reader";
import { GMAIL_QUOTA_UNITS } from "@pochimail/net/egress/rate-limit";
import { messageListSchema } from "./api.ts";
import type { GmailClient } from "./client.ts";
import { FLAGGED_LABELS } from "./mapping.ts";

const ID_PAGE_SIZE = 500;
const STATE_LISTINGS = [
  { place: "inbox", query: { labelIds: "INBOX" } },
  { place: "trash", query: { labelIds: "TRASH", includeSpamTrash: "true" } },
  { place: "trash", query: { labelIds: "SPAM", includeSpamTrash: "true" } },
  { place: "kept", query: {} },
] as const;

export async function listMessages(
  client: GmailClient,
  signal: CancelSignal,
  query: Record<string, string | number>,
) {
  const listed = await client.call({
    path: "messages",
    query,
    cost: GMAIL_QUOTA_UNITS.messagesList,
    signal,
  });
  if (!listed.ok) return listed;
  const parsed = messageListSchema.safeParse(listed.value.json);
  return parsed.success
    ? ok(parsed.data)
    : err(new ProviderFailed("Unexpected Gmail message list"));
}

async function idPage(
  client: GmailClient,
  signal: CancelSignal,
  query: Record<string, string>,
  token: string,
) {
  const listed = await listMessages(client, signal, {
    ...query,
    maxResults: ID_PAGE_SIZE,
    ...(token === "" ? {} : { pageToken: token }),
  });
  if (!listed.ok) return listed;
  return ok({
    ids: listed.value.messages.map((m) => messageIdSchema.parse(m.id)),
    nextToken: listed.value.nextPageToken,
  });
}

/** One label per listing, because Gmail matches several `labelIds` together, not either. */
export async function flaggedIds(
  client: GmailClient,
  page: string | null,
  signal: CancelSignal,
): AsyncResult<FlaggedIds, MailProviderError> {
  const [label = FLAGGED_LABELS[0], token = ""] = page?.split(":") ?? [];
  const found = await idPage(client, signal, { labelIds: label }, token);
  if (!found.ok) return found;
  const { ids, nextToken } = found.value;
  const nextLabel = FLAGGED_LABELS[FLAGGED_LABELS.findIndex((l) => l === label) + 1];
  const after = nextLabel === undefined ? null : `${nextLabel}:`;
  return ok({ ids, next: nextToken === undefined ? after : `${label}:${nextToken}` });
}

export async function mailboxState(
  client: GmailClient,
  page: string | null,
  signal: CancelSignal,
): AsyncResult<MailboxStatePage, MailProviderError> {
  const [index = "0", token = ""] = page?.split(":") ?? [];
  const at = Number(index);
  const listing = STATE_LISTINGS[at];
  if (listing === undefined) return err(new ProviderFailed("Unexpected Gmail state page"));
  const found = await idPage(client, signal, listing.query, token);
  if (!found.ok) return found;
  const { ids, nextToken } = found.value;
  const after = at + 1 < STATE_LISTINGS.length ? `${at + 1}:` : null;
  return ok({
    place: listing.place,
    ids,
    next: nextToken === undefined ? after : `${at}:${nextToken}`,
  });
}

/** The ids Gmail answers 404 for, a few at a time. */
export async function missingIds(
  client: GmailClient,
  ids: readonly MessageId[],
  concurrency: number,
  signal: CancelSignal,
): AsyncResult<readonly MessageId[], MailProviderError> {
  const gone: MessageId[] = [];
  for (let i = 0; i < ids.length; i += concurrency) {
    const chunk = ids.slice(i, i + concurrency);
    const replies = await Promise.all(
      chunk.map(async (id) => ({
        id,
        reply: await client.call({
          path: `messages/${encodeURIComponent(id)}`,
          query: { format: "minimal", fields: "id" },
          cost: GMAIL_QUOTA_UNITS.messagesGet,
          signal,
        }),
      })),
    );
    for (const { id, reply } of replies) {
      if (!reply.ok) return reply;
      if (reply.value.status === 404) gone.push(id);
    }
  }
  return ok(gone);
}
