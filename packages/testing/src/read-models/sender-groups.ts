import type {
  MailboxFacts,
  SenderGroup,
  SenderGroupSort,
} from "@pochimail/cleanup/ports/mailbox-facts";
import type { MessageId } from "@pochimail/kernel/ids";
import { ok } from "@pochimail/kernel/result";
import type { Message } from "@pochimail/mailbox/model/message";
import { byText, type Data, key } from "../in-memory-store-data.ts";
import { handledTest } from "./handled.ts";

/** The decided mail of one account (and type) that is not archived or trashed: the same selection the SQLite read model makes. */
function decided(d: Data, ws: string, accountId: string, category?: string): Message[] {
  const handled = handledTest(d, ws);
  return [...d.messages.values()].filter(
    (m) =>
      m.workspaceId === ws &&
      !handled(m) &&
      m.accountId === accountId &&
      (category === undefined || m.category === category) &&
      d.derived.has(key(ws, m.id)),
  );
}

const domainOf = (d: Data, ws: string, m: Message): string | null =>
  d.senderDomains.get(key(ws, m.accountId, m.senderHash))?.domain ?? null;

const groupKey = (domain: string | null, m: Message): string =>
  domain === null ? `s:${m.senderHash}` : `d:${domain}`;

const WEEK = 7 * 86_400_000;
const weeksOf = (g: SenderGroup): number =>
  Math.max(1, (Date.parse(g.lastReceivedAt) - Date.parse(g.firstReceivedAt)) / WEEK);
const SORTS: Record<SenderGroupSort, (a: SenderGroup, b: SenderGroup) => number> = {
  impact: (a, b) => b.count * (b.count / weeksOf(b)) - a.count * (a.count / weeksOf(a)),
  recent: (a, b) => byText(b.lastReceivedAt, a.lastReceivedAt),
  name: (a, b) => byText(a.domain ?? a.senderHash ?? "", b.domain ?? b.senderHash ?? ""),
};

/** The review lists' groups and summaries, built from the rows like the SQL aggregates do. */
export function senderGroupsOver(
  data: () => Data,
): Pick<MailboxFacts, "senderGroups" | "messageIdsOfSenders" | "typeSummary" | "unindexedSenders"> {
  return {
    senderGroups: async (ws, accountId, q) => {
      const d = data();
      const byKey = new Map<string, Message[]>();
      for (const m of decided(d, ws, accountId, q.category)) {
        const domain = domainOf(d, ws, m);
        if (q.domain !== undefined && domain !== q.domain) continue;
        const k = q.domain === undefined ? groupKey(domain, m) : `s:${m.senderHash}`;
        byKey.set(k, [...(byKey.get(k) ?? []), m]);
      }
      const groups: SenderGroup[] = [...byKey].map(([k, mail]) => {
        const byNewest = [...mail].sort((a, b) => byText(b.receivedAt, a.receivedAt));
        const newest = byNewest[0] as Message;
        const oldest = byNewest.at(-1) as Message;
        const sizes = mail.flatMap((m) => (m.size === undefined ? [] : [m.size]));
        const hashes = new Set(mail.map((m) => m.senderHash));
        return {
          key: k,
          domain: domainOf(d, ws, newest),
          senders: hashes.size,
          latestMessageId: newest.id,
          count: mail.length,
          firstReceivedAt: oldest.receivedAt,
          lastReceivedAt: newest.receivedAt,
          size: sizes.length === 0 ? null : sizes.reduce((sum, size) => sum + size, 0),
          suspicious: mail.some((m) => m.suspicious !== undefined),
          protecting: mail.some((m) =>
            q.protectingSignals.some((kind) => d.signals.has(key(ws, m.id, kind))),
          ),
          canUnsubscribe: mail.some((m) => m.hasListUnsubscribe),
          senderHash: hashes.size === 1 ? newest.senderHash : null,
        };
      });
      return ok(
        groups
          .sort((a, b) => SORTS[q.sort](a, b) || byText(a.key, b.key))
          .slice(q.offset, q.offset + Math.max(1, Math.floor(q.limit))),
      );
    },
    messageIdsOfSenders: async (ws, accountId, category, keys, limit) => {
      const d = data();
      return ok(
        decided(d, ws, accountId, category)
          .filter(
            (m) =>
              keys.includes(groupKey(domainOf(d, ws, m), m)) || keys.includes(`s:${m.senderHash}`),
          )
          .sort((a, b) => byText(b.receivedAt, a.receivedAt) || byText(a.id, b.id))
          .slice(0, Math.max(0, Math.floor(limit)))
          .map((m): MessageId => m.id),
      );
    },
    typeSummary: async (ws, accountId) => {
      const mail = decided(data(), ws, accountId);
      return ok(
        [...new Set(mail.map((m) => m.category))].map((category) => {
          const ofType = mail.filter((m) => m.category === category);
          return {
            category,
            senders: new Set(ofType.map((m) => m.senderHash)).size,
            emails: ofType.length,
            canUnsubscribe: new Set(
              ofType.filter((m) => m.hasListUnsubscribe).map((m) => m.senderHash),
            ).size,
          };
        }),
      );
    },
    unindexedSenders: async (ws, accountId, limit) => {
      const d = data();
      const found = new Map<string, MessageId>();
      for (const m of decided(d, ws, accountId))
        if (m.senderHash !== "" && domainOf(d, ws, m) === null && !found.has(m.senderHash))
          found.set(m.senderHash, m.id);
      return ok(
        [...found]
          .slice(0, Math.max(1, Math.floor(limit)))
          .map(([senderHash, messageId]) => ({ senderHash, messageId })),
      );
    },
  };
}
