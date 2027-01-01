import type { AccountId, WorkspaceId } from "@pochimail/kernel/ids";
import { MessageId, ThreadId } from "@pochimail/kernel/ids";
import { emailAddressSchema } from "@pochimail/kernel/schemas";
import { type IncomingMessage, incomingMessageSchema } from "@pochimail/mailbox/model/message";
import { offersOneClick } from "@pochimail/net/egress/one-click-unsubscribe";
import type { GraphMessage } from "./api.ts";
import type { Folders } from "./folders.ts";

export interface Identity {
  readonly workspaceId: WorkspaceId;
  readonly accountId: AccountId;
}

type Places = Pick<Folders, "inbox" | "binned">;

/** Where the message is, when Graph says which folder holds it. */
const placeOf = ({ parentFolderId }: GraphMessage, places: Places | undefined) =>
  parentFolderId === undefined || places === undefined
    ? {}
    : {
        outOfInbox: parentFolderId !== places.inbox,
        trashed: places.binned.has(parentFolderId),
      };

/** `files` is how many attached files the message has, where that is known. */
export function toIncoming(
  message: GraphMessage,
  identity: Identity,
  files?: number,
  places?: Places,
): IncomingMessage | null {
  const id = MessageId(message.id);
  const threadId = ThreadId(message.conversationId);
  const from = message.from?.emailAddress?.address?.toLowerCase();
  const receivedMs = Date.parse(message.receivedDateTime);
  const header = (name: string) =>
    message.internetMessageHeaders.find((h) => h.name.toLowerCase() === name)?.value;
  const unsubscribe = header("list-unsubscribe");
  const savedCount = message.hasAttachments === false ? 0 : files;
  const size = Number(message.singleValueExtendedProperties?.[0]?.value);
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
    flagged: message.flag?.flagStatus === "flagged",
    ...placeOf(message, places),
    ...(savedCount === undefined ? {} : { savedCount }),
    ...(Number.isSafeInteger(size) && size >= 0 ? { size } : {}),
    topicIds: [],
  });
  return parsed.success ? parsed.data : null;
}
