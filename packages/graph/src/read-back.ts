import type { MailProviderError } from "@pochimail/actions/ports/mail-commands";
import type { AsyncResult, CancelSignal } from "@pochimail/kernel/common";
import { ProviderFailed } from "@pochimail/kernel/errors";
import { err, ok } from "@pochimail/kernel/result";
import type { IncomingMessage } from "@pochimail/mailbox/model/message";
import { isWithin } from "@pochimail/mailbox/policies/read-depth";
import type { SyncBatch } from "@pochimail/mailbox/ports/mail-reader";
import { deltaSchema, deltaUrl } from "./api.ts";
import type { GraphClient } from "./client.ts";
import { encodeCursor, type GraphPosition, linkSchema } from "./cursor.ts";

interface ReadBackDeps {
  readonly client: GraphClient;
  readonly pageSize: number;
  readonly messages: (ids: readonly string[]) => AsyncResult<IncomingMessage[], MailProviderError>;
}

/** One page of a folder walked again, for the mail between the new date and the old one. */
export async function readBack(
  { client, pageSize, messages }: ReadBackDeps,
  position: GraphPosition,
  back: NonNullable<GraphPosition["back"]>,
  signal: CancelSignal,
): AsyncResult<SyncBatch, MailProviderError> {
  const [folder = "", ...rest] = back.queue;
  const reply = await client.get({
    url: back.next ?? deltaUrl(folder),
    prefer: `odata.maxpagesize=${pageSize}`,
    signal,
  });
  if (!reply.ok) return reply;
  // A page link Graph no longer honours would be asked for ever: the folder starts over.
  if (reply.value.status === 410 && back.next !== null)
    return ok({
      messages: [],
      nextCursor: encodeCursor({ ...position, back: { ...back, next: null } }),
      hasMore: true,
      restarted: false,
    });
  const gone = reply.value.status === 404;
  const parsed = deltaSchema.safeParse(gone ? { value: [] } : reply.value.json);
  if (!parsed.success) return err(new ProviderFailed("Unexpected Graph delta"));
  const older = (received: string | undefined) =>
    received === undefined ||
    (isWithin(received, position.since) && !isWithin(received, back.before));
  const ids = parsed.data.value
    .filter((m) => m["@removed"] === undefined && older(m.receivedDateTime))
    .map((m) => m.id);
  const read = await messages([...new Set(ids)]);
  if (!read.ok) return read;
  const next = linkSchema.safeParse(parsed.data["@odata.nextLink"]).data ?? null;
  // The walk's delta link is left unused: the one already held knows every change since.
  const queue = next === null ? rest : back.queue;
  const { back: _, ...after } = position;
  return ok({
    messages: read.value.filter((m) => older(m.receivedAt)),
    nextCursor: encodeCursor(
      queue.length === 0 ? after : { ...after, back: { ...back, queue, next } },
    ),
    // The usual round follows, for what arrived meanwhile.
    hasMore: true,
    restarted: false,
  });
}
