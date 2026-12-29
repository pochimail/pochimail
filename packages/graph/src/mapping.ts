import type { AccountId, WorkspaceId } from "@pochimail/kernel/ids";
import { MessageId, ThreadId } from "@pochimail/kernel/ids";
import { emailAddressSchema } from "@pochimail/kernel/schemas";
import { type IncomingMessage, incomingMessageSchema } from "@pochimail/mailbox/model/message";
import { offersOneClick } from "@pochimail/net/egress/one-click-unsubscribe";
import type { GraphMessage } from "./api.ts";

export interface Identity {
  readonly workspaceId: WorkspaceId;
  readonly accountId: AccountId;
}

export function toIncoming(message: GraphMessage, identity: Identity): IncomingMessage | null {
  const id = MessageId(message.id);
  const threadId = ThreadId(message.conversationId);
  const from = message.from?.emailAddress?.address?.toLowerCase();
  const receivedMs = Date.parse(message.receivedDateTime);
  const header = (name: string) =>
    message.internetMessageHeaders.find((h) => h.name.toLowerCase() === name)?.value;
  const unsubscribe = header("list-unsubscribe");
  if (!id.ok || !threadId.ok || !Number.isFinite(receivedMs)) return null;
  const parsed = incomingMessageSchema.safeParse({
    schemaVersion: 1,
    id: id.value,
    workspaceId: identity.workspaceId,
    accountId: identity.accountId,
    threadId: threadId.value,
    from,
    to: message.toRecipients
      .map((r) => r.emailAddress?.address?.toLowerCase())
      .filter((a) => emailAddressSchema.safeParse(a).success),
    subject: message.subject ?? "",
    snippet: "",
    receivedAt: new Date(receivedMs).toISOString(),
    hasListUnsubscribe: unsubscribe !== undefined,
    hasOneClickUnsubscribe:
      unsubscribe !== undefined &&
      offersOneClick({
        listUnsubscribe: unsubscribe,
        listUnsubscribePost: header("list-unsubscribe-post"),
      }),
    opened: message.isRead,
    // Inline pictures are not attachments to Graph; how many files there are is not read yet.
    ...(message.hasAttachments === false ? { savedCount: 0 } : {}),
    topicIds: [],
  });
  return parsed.success ? parsed.data : null;
}
