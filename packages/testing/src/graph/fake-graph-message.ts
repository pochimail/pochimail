import type { FakeGraphAttachment } from "./fake-graph-attachments.ts";

export interface FakeGraphMessage {
  readonly id: string;
  readonly threadId: string;
  readonly receivedAt: string;
  readonly from: string;
  readonly to: readonly string[];
  readonly subject: string;
  readonly snippet: string;
  readonly hasListUnsubscribe: boolean;
  readonly opened: boolean;
  readonly hasAttachments?: boolean;
}

export interface Stored {
  readonly message: FakeGraphMessage;
  folder: string;
  opened: boolean;
  senderName: string;
  seq: number;
  categories: readonly string[];
  files: FakeGraphAttachment[];
  flagged?: boolean;
}

const recipient = (address: string, name = "") => ({ emailAddress: { name, address } });

export const deltaItem = ({ id, receivedAt }: FakeGraphMessage, from: number): object => ({
  id,
  ...(from === 0 ? { receivedDateTime: receivedAt } : {}),
});

export const render = (s: Stored) => ({
  id: s.message.id,
  conversationId: s.message.threadId,
  parentFolderId: s.folder,
  receivedDateTime: s.message.receivedAt,
  webLink: `https://outlook.live.com/owa/?ItemID=${encodeURIComponent(s.message.id)}`,
  isRead: s.opened,
  flag: { flagStatus: s.flagged === true ? "flagged" : "notFlagged" },
  // Like Graph, inline attachments alone do not count.
  hasAttachments: s.message.hasAttachments ?? s.files.some((file) => !file.isInline),
  subject: s.message.subject,
  from: recipient(s.message.from, s.senderName),
  toRecipients: s.message.to.map((a) => recipient(a)),
  categories: s.categories,
  internetMessageHeaders: s.message.hasListUnsubscribe
    ? [
        { name: "List-Unsubscribe", value: "<https://unsub.example.com/u/1>" },
        { name: "List-Unsubscribe-Post", value: "List-Unsubscribe=One-Click" },
      ]
    : [],
});
