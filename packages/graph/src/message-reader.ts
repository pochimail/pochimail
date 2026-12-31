import type { CancelSignal } from "@pochimail/kernel/common";
import { BadRequest, type GraphClient } from "./client.ts";

// Graph can only return all headers or none; only the unsubscribe ones are read.
const MESSAGE_QUERY =
  "?$select=id,conversationId,parentFolderId,subject,receivedDateTime,isRead,flag,hasAttachments,from,toRecipients,internetMessageHeaders";
// Messages have no size property: PidTagMessageSize is the MAPI one.
const SIZE_FILTER = encodeURIComponent("id eq 'Integer 0x0E08'");
const SIZED_QUERY = `${MESSAGE_QUERY}&$expand=singleValueExtendedProperties($filter=${SIZE_FILTER})`;

/** Reads messages with their size; a mailbox that refuses the size is read without it from then on. */
export function createMessageReader(client: GraphClient) {
  let query = SIZED_QUERY;
  return async (ids: readonly string[], signal: CancelSignal) => {
    const replies = await client.perMessage(ids, query, signal);
    const refused = replies.some((reply) => !reply.ok && reply.error instanceof BadRequest);
    if (!refused || query === MESSAGE_QUERY) return replies;
    query = MESSAGE_QUERY;
    return client.perMessage(ids, query, signal);
  };
}
