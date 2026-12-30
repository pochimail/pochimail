import { createHash } from "node:crypto";
import type { AccountId, WorkspaceId } from "@pochimail/kernel/ids";
import { MessageId, ThreadId } from "@pochimail/kernel/ids";
import { emailAddressSchema } from "@pochimail/kernel/schemas";
import { type IncomingMessage, incomingMessageSchema } from "@pochimail/mailbox/model/message";
import type {
  FetchMessageObject,
  MessageStructureObject,
} from "@pochimail/net/egress/imap-connection";
import { offersOneClick } from "@pochimail/net/egress/one-click-unsubscribe";

export interface Identity {
  readonly workspaceId: WorkspaceId;
  readonly accountId: AccountId;
}

export const UNSUBSCRIBE_HEADERS = ["List-Unsubscribe", "List-Unsubscribe-Post"];
export const SYNC_HEADERS = [...UNSUBSCRIBE_HEADERS, "References"];

/** A Message-ID may hold a domain or an address, so only its hash is ever kept. */
export const imapId = (key: string): string =>
  `imap_${createHash("sha256").update(key).digest("hex").slice(0, 32)}`;

/** Stable when UIDVALIDITY changes, unlike the UID. */
export const messageIdOf = (message: FetchMessageObject): string =>
  imapId(
    message.envelope?.messageId?.trim() ||
      JSON.stringify([message.internalDate, message.size, message.envelope?.from]),
  );

export function readHeaders(raw: Buffer | undefined): Map<string, string> {
  const lines = (raw?.toString("utf8") ?? "").replace(/\r?\n[ \t]+/g, " ").split(/\r?\n/);
  return new Map(
    lines.flatMap((line) => {
      const colon = line.indexOf(":");
      if (colon < 1) return [];
      return [[line.slice(0, colon).toLowerCase(), line.slice(colon + 1).trim()] as const];
    }),
  );
}

const addresses = (list: readonly { address?: string | undefined }[] | undefined): string[] =>
  (list ?? [])
    .map((entry) => entry.address?.toLowerCase() ?? "")
    .filter((address) => emailAddressSchema.safeParse(address).success);

const PICTURE = /^image\/(png|jpeg|gif|webp)$/;

const isFile = (part: MessageStructureObject): boolean =>
  part.disposition?.toLowerCase() === "attachment" ||
  Boolean(part.dispositionParameters?.filename || part.parameters?.name);

function holdsOnlyTextAndPictures(part: MessageStructureObject): boolean {
  const type = part.type.toLowerCase();
  if (type === "multipart/related" || type === "multipart/alternative") {
    const parts = part.childNodes ?? [];
    return parts.length > 0 && parts.every(holdsOnlyTextAndPictures);
  }
  if (isFile(part)) return false;
  if (type === "text/plain" || type === "text/html") return true;
  return PICTURE.test(type) && part.id !== undefined;
}

/** `undefined` when the structure does not say: the mail then stays Protected. */
function savedCountOf(root: MessageStructureObject | undefined): number | undefined {
  if (root === undefined) return undefined;
  if (holdsOnlyTextAndPictures(root)) return 0;
  const parts = [root];
  for (let i = 0; i < parts.length; i++) parts.push(...(parts[i]?.childNodes ?? []));
  const files = parts.filter((part) => part.childNodes === undefined && isFile(part)).length;
  return files > 0 ? files : undefined;
}

export const IMPORTANT_KEYWORD = "$Important";
const FLAGGED = ["\\Flagged", IMPORTANT_KEYWORD];

export function toIncoming(
  message: FetchMessageObject,
  identity: Identity,
): IncomingMessage | null {
  const found = readHeaders(message.headers);
  const root =
    found.get("references")?.match(/<[^<>]*>/)?.[0] ?? message.envelope?.inReplyTo?.trim();
  const id = MessageId(messageIdOf(message));
  const threadId = ThreadId(root ? imapId(root) : messageIdOf(message));
  const receivedAt = new Date(message.internalDate ?? Number.NaN);
  const unsubscribe = found.get("list-unsubscribe");
  const saved = savedCountOf(message.bodyStructure);
  if (!id.ok || !threadId.ok || Number.isNaN(receivedAt.getTime())) return null;
  const parsed = incomingMessageSchema.safeParse({
    schemaVersion: 1,
    id: id.value,
    workspaceId: identity.workspaceId,
    accountId: identity.accountId,
    threadId: threadId.value,
    from: addresses(message.envelope?.from)[0],
    to: addresses(message.envelope?.to),
    subject: message.envelope?.subject ?? "",
    snippet: "",
    receivedAt: receivedAt.toISOString(),
    hasListUnsubscribe: unsubscribe !== undefined,
    hasOneClickUnsubscribe:
      unsubscribe !== undefined &&
      offersOneClick({
        listUnsubscribe: unsubscribe,
        listUnsubscribePost: found.get("list-unsubscribe-post"),
      }),
    opened: message.flags?.has("\\Seen") ?? false,
    flagged: FLAGGED.some((flag) => message.flags?.has(flag)),
    ...(message.size === undefined ? {} : { size: message.size }),
    ...(saved === undefined ? {} : { savedCount: saved }),
    topicIds: [],
  });
  return parsed.success ? parsed.data : null;
}
