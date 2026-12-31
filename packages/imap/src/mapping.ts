import { createHash } from "node:crypto";
import type { AccountId, WorkspaceId } from "@pochimail/kernel/ids";
import { MessageId, ThreadId } from "@pochimail/kernel/ids";
import { emailAddressSchema } from "@pochimail/kernel/schemas";
import { type IncomingMessage, incomingMessageSchema } from "@pochimail/mailbox/model/message";
import type { FetchMessageObject } from "@pochimail/net/egress/imap-connection";
import { offersOneClick } from "@pochimail/net/egress/one-click-unsubscribe";
import { savedCountOf } from "./structure.ts";

export interface Identity {
  readonly workspaceId: WorkspaceId;
  readonly accountId: AccountId;
}

export const UNSUBSCRIBE_HEADERS = ["List-Unsubscribe", "List-Unsubscribe-Post"];
export const SYNC_HEADERS = [...UNSUBSCRIBE_HEADERS, "References"];

/** A Message-ID may hold a domain or an address, so only its hash is ever kept. */
export const imapId = (key: string): string =>
  `imap_${createHash("sha256").update(key).digest("hex").slice(0, 32)}`;

/** Two accounts can hold the same email, and a message is stored by its id alone. */
export const idIn = (accountId: AccountId, key: string): string => imapId(`${accountId}\n${key}`);

/** Stable when UIDVALIDITY changes, unlike the UID. */
export const messageIdOf = (message: FetchMessageObject, accountId: AccountId): string =>
  idIn(
    accountId,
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

export const IMPORTANT_KEYWORD = "$Important";
const FLAGGED = ["\\Flagged", IMPORTANT_KEYWORD];

export function toIncoming(
  message: FetchMessageObject,
  identity: Identity,
): IncomingMessage | null {
  const found = readHeaders(message.headers);
  const root =
    found.get("references")?.match(/<[^<>]*>/)?.[0] ?? message.envelope?.inReplyTo?.trim();
  const own = messageIdOf(message, identity.accountId);
  const id = MessageId(own);
  const threadId = ThreadId(root ? idIn(identity.accountId, root) : own);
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
