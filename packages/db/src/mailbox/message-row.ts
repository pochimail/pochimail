import { type Message, messageSchema } from "@pochimail/mailbox/model/message";
import type { DisplayFieldsCache } from "../shared/display-fields-cache.ts";
import type { Row } from "../shared/sql.ts";
import { suspiciousOf } from "../shared/suspicious-reasons.ts";
import { flag, json, placeholderAddress, text } from "../shared/values.ts";

export const MESSAGE_COLUMNS =
  "workspace_id, id, account_id, thread_id, sender_hash, received_at, has_list_unsubscribe, has_one_click_unsubscribe, opened, size, saved_count, saved_size, archived, topic_ids, suspicious_reason_code, suspicious_confidence, category, account_event, flagged";

export const messageOf = (r: Row, cache: DisplayFieldsCache): Message => {
  const ws = text(r.workspace_id);
  const id = text(r.id);
  const fields = cache.of(ws, id);
  const suspicious = suspiciousOf(r);
  return messageSchema.parse({
    schemaVersion: 1,
    id,
    workspaceId: ws,
    accountId: r.account_id,
    threadId: r.thread_id,
    from: fields.from ?? placeholderAddress(text(r.sender_hash)),
    to: fields.to ?? [],
    subject: fields.subject ?? "",
    snippet: fields.snippet ?? "",
    receivedAt: r.received_at,
    hasListUnsubscribe: flag(r.has_list_unsubscribe),
    hasOneClickUnsubscribe: flag(r.has_one_click_unsubscribe),
    opened: flag(r.opened),
    ...(r.flagged === null ? {} : { flagged: flag(r.flagged) }),
    ...(r.size === null ? {} : { size: r.size }),
    ...(r.saved_count === null ? {} : { savedCount: r.saved_count }),
    ...(r.saved_size === null ? {} : { savedSize: r.saved_size }),
    ...(r.archived === null ? {} : { archived: flag(r.archived) }),
    topicIds: json(r.topic_ids),
    ...(suspicious === undefined ? {} : { suspicious }),
    ...(r.account_event === null ? {} : { accountEvent: r.account_event }),
    category: r.category,
    senderHash: text(r.sender_hash),
  });
};
