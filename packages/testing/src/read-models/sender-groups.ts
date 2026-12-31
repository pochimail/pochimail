import {
  type ReviewFilter,
  ATTENTION_SIGNALS_BY_FILTER as SIGNAL,
} from "@pochimail/cleanup/policies/review-filters";
import { confidenceOf } from "@pochimail/cleanup/policies/sender-confidence";
import type {
  SenderGroup,
  SenderGroupSort,
  SenderGroupsQuery,
  SenderReads,
} from "@pochimail/cleanup/ports/mailbox-facts";
import type { SectionReads } from "@pochimail/cleanup/ports/section-reads";
import { CLEANABLE_LABELS } from "@pochimail/kernel/cleanable";
import { UNSURE_BELOW } from "@pochimail/kernel/confidence";
import { FREE_MAIL_HOSTS } from "@pochimail/kernel/free-mail";
import type { MessageId } from "@pochimail/kernel/ids";
import { ok } from "@pochimail/kernel/result";
import { fakeSenderHash } from "@pochimail/kernel/testing/fake-sender-hash";
import type { Message } from "@pochimail/mailbox/model/message";
import { byText, type Data, key } from "../in-memory-store-data.ts";
import { handledTest } from "./handled.ts";

export function isOwn(d: Data, ws: string, m: Message): boolean {
  const account = d.accounts.get(key(ws, m.accountId));
  return account !== undefined && m.senderHash === fakeSenderHash(m.accountId, account.address);
}

export const isOwnCleanable = (d: Data, ws: string, m: Message): boolean =>
  CLEANABLE_LABELS.some((label) => label === m.category) && isOwn(d, ws, m);

export function decided(d: Data, ws: string, accountId: string, category?: string): Message[] {
  const handled = handledTest(d, ws);
  return [...d.messages.values()].filter(
    (m) =>
      m.workspaceId === ws &&
      !handled(m) &&
      !isOwnCleanable(d, ws, m) &&
      m.accountId === accountId &&
      (category === undefined || m.category === category) &&
      d.derived.has(key(ws, m.id)),
  );
}

export const domainOf = (d: Data, ws: string, m: Message): string | null =>
  d.senderDomains.get(key(ws, m.accountId, m.senderHash))?.domain ?? null;

export const groupKey = (domain: string | null, m: Message): string =>
  domain === null || FREE_MAIL_HOSTS.has(domain) ? `s:${m.senderHash}` : `d:${domain}`;

const WEEK = 7 * 86_400_000;
const weeksOf = (g: SenderGroup): number =>
  Math.max(1, (Date.parse(g.lastReceivedAt) - Date.parse(g.firstReceivedAt)) / WEEK);
const SORTS: Record<SenderGroupSort, (a: SenderGroup, b: SenderGroup) => number> = {
  volume: (a, b) => b.count - a.count,
  impact: (a, b) => b.count * (b.count / weeksOf(b)) - a.count * (a.count / weeksOf(a)),
  recent: (a, b) => byText(b.lastReceivedAt, a.lastReceivedAt),
  oldest: (a, b) => byText(a.firstReceivedAt, b.firstReceivedAt),
  name: (a, b) => byText(a.domain ?? a.senderHash ?? "", b.domain ?? b.senderHash ?? ""),
};

export const isSure = (d: Data, ws: string, m: Message, kind: string): boolean =>
  (d.signals.get(key(ws, m.id, kind))?.confidence ?? 0) >= UNSURE_BELOW;

const isConfident = (d: Data, ws: string, m: Message): boolean =>
  (d.derived.get(key(ws, m.id))?.confidence ?? 0) >= UNSURE_BELOW;

export const isGuarded = (
  d: Data,
  ws: string,
  m: Message,
  protecting: readonly string[],
): boolean => protecting.some((kind) => d.signals.has(key(ws, m.id, kind)));

const isKeptSender = (d: Data, ws: string, m: Message): boolean =>
  m.senderHash !== "" &&
  [...d.keepRules.values()].some(
    (r) => r.workspaceId === ws && r.accountId === m.accountId && r.senderHash === m.senderHash,
  );

export const isActionable = (
  d: Data,
  ws: string,
  m: Message,
  protecting: readonly string[],
): boolean => isConfident(d, ws, m) && !isKeptSender(d, ws, m) && !isGuarded(d, ws, m, protecting);

function counted(d: Data, ws: string, m: Message, filter: ReviewFilter | undefined): boolean {
  switch (filter) {
    case undefined:
      return true;
    case "waiting":
      return isSure(d, ws, m, SIGNAL.waiting) && !isSure(d, ws, m, SIGNAL.important);
    case "deadlines":
      return isSure(d, ws, m, SIGNAL.deadlines);
    case "important":
      return isSure(d, ws, m, SIGNAL.important);
    default:
      return isConfident(d, ws, m);
  }
}

const isCleanup = (filter: ReviewFilter | undefined): boolean =>
  filter === "delete" || filter === "archive" || filter === "unsubscribe";

function shown(
  d: Data,
  ws: string,
  accountId: string,
  category: string,
  q: Pick<SenderGroupsQuery, "filter" | "protectingSignals">,
): Message[] {
  const all = decided(d, ws, accountId, category);
  const held = new Set(
    isCleanup(q.filter)
      ? all
          .filter((m) => isGuarded(d, ws, m, q.protectingSignals))
          .map((m) => groupKey(domainOf(d, ws, m), m))
      : [],
  );
  return all.filter(
    (m) => counted(d, ws, m, q.filter) && !held.has(groupKey(domainOf(d, ws, m), m)),
  );
}

function stays(q: Pick<SenderGroupsQuery, "filter" | "confidence">, g: SenderGroup): boolean {
  if (q.confidence !== undefined && g.confidence !== q.confidence) return false;
  return q.filter === "unsubscribe" ? g.canUnsubscribe && !g.kept : true;
}

export const isInInbox = (m: Message): boolean => m.outOfInbox !== true;

export const sizeOf = (mail: readonly Message[]): number | null => {
  const sizes = mail.flatMap((m) => (m.size === undefined ? [] : [m.size]));
  return sizes.length === 0 ? null : sizes.reduce((sum, size) => sum + size, 0);
};

export function groupsOf(
  d: Data,
  ws: string,
  accountId: string,
  q: Omit<SenderGroupsQuery, "sort" | "limit" | "offset">,
): SenderGroup[] {
  const byKey = new Map<string, Message[]>();
  for (const m of shown(d, ws, accountId, q.category, q)) {
    const domain = domainOf(d, ws, m);
    if (q.domain !== undefined && domain !== q.domain) continue;
    const k = q.domain === undefined ? groupKey(domain, m) : `s:${m.senderHash}`;
    byKey.set(k, [...(byKey.get(k) ?? []), m]);
  }
  return [...byKey]
    .map(([k, mail]): SenderGroup => {
      const byNewest = [...mail].sort((a, b) => byText(b.receivedAt, a.receivedAt));
      const newest = byNewest[0] as Message;
      const oldest = byNewest.at(-1) as Message;
      const hashes = new Set(mail.map((m) => m.senderHash));
      const one = hashes.size === 1;
      const protecting = mail.some((m) => isGuarded(d, ws, m, q.protectingSignals));
      const kept = mail.some((m) => isKeptSender(d, ws, m));
      const opened = mail.filter((m) => m.opened).length;
      const actionable = mail.filter((m) => isActionable(d, ws, m, q.protectingSignals));
      const confidence = confidenceOf({
        protecting,
        kept,
        opened,
        unsure: mail.filter((m) => !isConfident(d, ws, m)).length,
      });
      const archivable = (confidence === "protected" ? mail : actionable).filter(isInInbox);
      return {
        key: k,
        domain: domainOf(d, ws, newest),
        senders: hashes.size,
        latestMessageId: (byNewest.find((m) => m.hasOneClickUnsubscribe) ?? newest).id,
        count: mail.length,
        firstReceivedAt: oldest.receivedAt,
        lastReceivedAt: newest.receivedAt,
        size: sizeOf(mail),
        suspicious: mail.some((m) => m.suspicious !== undefined),
        protecting,
        canUnsubscribe: mail.some((m) => m.hasOneClickUnsubscribe),
        senderHash: one ? newest.senderHash : null,
        kept,
        opened,
        actionable: actionable.length,
        actionableSize: sizeOf(actionable),
        confidence,
        archivable: archivable.length,
        archivableSize: sizeOf(archivable),
      };
    })
    .filter((g) => stays(q, g));
}

export function senderGroupsOver(data: () => Data): Omit<SenderReads, keyof SectionReads> {
  return {
    senderGroups: async (ws, accountId, q) =>
      ok(
        groupsOf(data(), ws, accountId, q)
          .sort((a, b) => SORTS[q.sort](a, b) || byText(a.key, b.key))
          .slice(q.offset, q.offset + Math.max(1, Math.floor(q.limit))),
      ),
    emailsMatching: async (ws, accountIds, q) => {
      const groups = accountIds.flatMap((accountId) => groupsOf(data(), ws, accountId, q));
      return ok({
        emails: groups.reduce((sum, g) => sum + g.count, 0),
        size: groups.reduce((sum, g) => sum + (g.size ?? 0), 0),
      });
    },
    messageIdsOfSenders: async (ws, accountId, category, keys, limit, listed) => {
      const d = data();
      return ok(
        shown(d, ws, accountId, category, {
          protectingSignals: listed?.protectingSignals ?? [],
          ...(listed?.filter === undefined ? {} : { filter: listed.filter }),
        })
          .filter(
            (m) =>
              (keys.includes(groupKey(domainOf(d, ws, m), m)) ||
                keys.includes(`s:${m.senderHash}`)) &&
              (listed?.actionableOnly !== true ||
                isActionable(d, ws, m, listed.protectingSignals)) &&
              (listed?.inboxOnly !== true || isInInbox(m)),
          )
          .sort((a, b) => byText(b.receivedAt, a.receivedAt) || byText(a.id, b.id))
          .slice(0, Math.max(0, Math.floor(limit)))
          .map((m): MessageId => m.id),
      );
    },
    unindexedSenders: async (ws, accountId, limit) => {
      const d = data();
      const found = new Map<string, MessageId>();
      for (const m of decided(d, ws, accountId)) {
        const known = d.senderDomains.get(key(ws, m.accountId, m.senderHash));
        const unread = known === undefined || known.accountMail === null;
        if (m.senderHash !== "" && unread && !found.has(m.senderHash))
          found.set(m.senderHash, m.id);
      }
      return ok(
        [...found]
          .slice(0, Math.max(1, Math.floor(limit)))
          .map(([senderHash, messageId]) => ({ senderHash, messageId })),
      );
    },
  };
}
