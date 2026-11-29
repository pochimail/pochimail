import type { MailboxFacts, SenderGroup } from "@pochimail/cleanup/ports/mailbox-facts";
import type { MessageId } from "@pochimail/kernel/ids";
import { ok } from "@pochimail/kernel/result";
import type { Message } from "@pochimail/mailbox/model/message";
import { byText, type Data, key } from "../in-memory-store-data.ts";

/** The decided mail of one account and type: the same selection the SQLite read model makes. */
function decided(d: Data, ws: string, accountId: string, category: string): Message[] {
  return [...d.messages.values()].filter(
    (m) =>
      m.workspaceId === ws &&
      m.accountId === accountId &&
      m.category === category &&
      d.derived.has(key(ws, m.id)),
  );
}

/** The review lists' senders, built from the rows like the SQL aggregate does. */
export function senderGroupsOver(
  data: () => Data,
): Pick<MailboxFacts, "senderGroups" | "messageIdsOfSenders"> {
  return {
    senderGroups: async (ws, accountId, q) => {
      const d = data();
      const bySender = new Map<string, Message[]>();
      for (const m of decided(d, ws, accountId, q.category))
        bySender.set(m.senderHash, [...(bySender.get(m.senderHash) ?? []), m]);
      const groups: SenderGroup[] = [...bySender].map(([senderHash, mail]) => {
        const newest = [...mail].sort((a, b) => byText(b.receivedAt, a.receivedAt))[0] as Message;
        const sizes = mail.flatMap((m) => (m.size === undefined ? [] : [m.size]));
        return {
          senderHash,
          latestMessageId: newest.id,
          count: mail.length,
          lastReceivedAt: newest.receivedAt,
          size: sizes.length === 0 ? null : sizes.reduce((sum, size) => sum + size, 0),
          suspicious: mail.some((m) => m.suspicious !== undefined),
          protecting: mail.some((m) =>
            q.protectingSignals.some((kind) => d.signals.has(key(ws, m.id, kind))),
          ),
        };
      });
      const after = q.after;
      return ok(
        groups
          .filter(
            (g) =>
              after === undefined ||
              g.lastReceivedAt < after.lastReceivedAt ||
              (g.lastReceivedAt === after.lastReceivedAt && g.senderHash > after.senderHash),
          )
          .sort(
            (a, b) =>
              byText(b.lastReceivedAt, a.lastReceivedAt) || byText(a.senderHash, b.senderHash),
          )
          .slice(0, Math.max(1, Math.floor(q.limit))),
      );
    },
    messageIdsOfSenders: async (ws, accountId, category, senderHashes, limit) =>
      ok(
        decided(data(), ws, accountId, category)
          .filter((m) => senderHashes.includes(m.senderHash))
          .sort((a, b) => byText(b.receivedAt, a.receivedAt) || byText(a.id, b.id))
          .slice(0, Math.max(0, Math.floor(limit)))
          .map((m): MessageId => m.id),
      ),
  };
}
