import type { AccountId, WorkspaceId } from "@pochimail/kernel/ids";
import { MessageId, ThreadId } from "@pochimail/kernel/ids";
import { emailAddressSchema } from "@pochimail/kernel/schemas";
import { type IncomingMessage, incomingMessageSchema } from "@pochimail/mailbox/model/message";
import { offersOneClick } from "@pochimail/net/egress/one-click-unsubscribe";
import type { GmailAttachmentPart, GmailMetadata } from "./api.ts";

export interface Identity {
  readonly workspaceId: WorkspaceId;
  readonly accountId: AccountId;
}

export const SYNC_HEADERS = [
  "From",
  "To",
  "Subject",
  "List-Unsubscribe",
  "List-Unsubscribe-Post",
] as const;

const ADDRESS = /<([^<>\s]+@[^<>\s]+)>|([^\s,<>";]+@[^\s,<>";]+)/g;

function addresses(value: string | undefined): string[] {
  if (value === undefined) return [];
  return [...value.matchAll(ADDRESS)].map((m) => (m[1] ?? m[2] ?? "").toLowerCase());
}

function header(message: GmailMetadata, name: string): string | undefined {
  return message.payload.headers.find((h) => h.name.toLowerCase() === name.toLowerCase())?.value;
}

function attachmentCount(payload: GmailMetadata["payload"]): number | undefined {
  const files = payload.parts.filter((p) => p.filename !== "").length;
  if (files > 0) return files;
  if (payload.filename !== "") return 1;
  const type = payload.mimeType.toLowerCase();
  if (type === "multipart/mixed") return 1;
  if (type.startsWith("text/") || type === "multipart/alternative") return 0;
  return undefined;
}

export const needsParts = (message: GmailMetadata): boolean =>
  message.payload.mimeType.toLowerCase() === "multipart/related" &&
  header(message, "List-Unsubscribe") !== undefined;

const PICTURE = /^image\/(png|jpeg|gif|webp)$/;

function holdsOnlyTextAndPictures(part: GmailAttachmentPart): boolean {
  const type = part.mimeType.toLowerCase();
  if (type === "multipart/related" || type === "multipart/alternative")
    return part.parts.length > 0 && part.parts.every(holdsOnlyTextAndPictures);
  if (type === "text/plain" || type === "text/html") return part.filename === "";
  return PICTURE.test(type) && part.headers.some((h) => h.name.toLowerCase() === "content-id");
}

/** A star, or Gmail's own "important" mark: either protects the mail. */
export const FLAGGED_LABELS = ["STARRED", "IMPORTANT"] as const;

export function toIncoming(
  message: GmailMetadata,
  identity: Identity,
  tree?: GmailAttachmentPart,
): IncomingMessage | null {
  const id = MessageId(message.id);
  const threadId = ThreadId(message.threadId);
  const [from] = addresses(header(message, "From"));
  const receivedMs = Number(message.internalDate);
  const saved =
    tree !== undefined && holdsOnlyTextAndPictures(tree) ? 0 : attachmentCount(message.payload);
  const unsubscribe = header(message, "List-Unsubscribe");
  if (!id.ok || !threadId.ok || from === undefined || !Number.isFinite(receivedMs)) return null;
  const parsed = incomingMessageSchema.safeParse({
    schemaVersion: 1,
    id: id.value,
    workspaceId: identity.workspaceId,
    accountId: identity.accountId,
    threadId: threadId.value,
    from,
    to: addresses(header(message, "To")).filter((a) => emailAddressSchema.safeParse(a).success),
    subject: header(message, "Subject") ?? "",
    snippet: "",
    receivedAt: new Date(receivedMs).toISOString(),
    hasListUnsubscribe: unsubscribe !== undefined,
    hasOneClickUnsubscribe:
      unsubscribe !== undefined &&
      offersOneClick({
        listUnsubscribe: unsubscribe,
        listUnsubscribePost: header(message, "List-Unsubscribe-Post"),
      }),
    opened: !message.labelIds.includes("UNREAD"),
    flagged: FLAGGED_LABELS.some((label) => message.labelIds.includes(label)),
    outOfInbox: !message.labelIds.includes("INBOX"),
    // Spam is binned mail too: Gmail lists neither unless asked.
    trashed: message.labelIds.includes("TRASH") || message.labelIds.includes("SPAM"),
    ...(message.sizeEstimate === undefined ? {} : { size: message.sizeEstimate }),
    ...(saved === undefined ? {} : { savedCount: saved }),
    topicIds: [],
  });
  return parsed.success ? parsed.data : null;
}
