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
import { UNSURE_BELOW } from "@pochimail/kernel/confidence";
import type { MessageId } from "@pochimail/kernel/ids";
import { ok } from "@pochimail/kernel/result";
import type { Message } from "@pochimail/mailbox/model/message";
import { byText, type Data, key } from "../in-memory-store-data.ts";
import { handledTest } from "./handled.ts";

/** The decided mail of one account (and type) that is not archived or trashed: the same selection the SQLite read model makes. */
export function decided(d: Data, ws: string, accountId: string, category?: string): Message[] {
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

export const domainOf = (d: Data, ws: string, m: Message): string | null =>
  d.senderDomains.get(key(ws, m.accountId, m.senderHash))?.domain ?? null;

export const groupKey = (domain: string | null, m: Message): string =>
  domain === null ? `s:${m.senderHash}` : `d:${domain}`;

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

const isGuarded = (d: Data, ws: string, m: Message, protecting: readonly string[]): boolean =>
  protecting.some((kind) => d.signals.has(key(ws, m.id, kind)));

/** The person marked the sender of `m` Keep. */
const isKeptSender = (d: Data, ws: string, m: Message): boolean =>
  m.senderHash !== "" &&
  [...d.keepRules.values()].some(
    (r) => r.workspaceId === ws && r.accountId === m.accountId && r.senderHash === m.senderHash,
  );

/** Sure of its type, sender not kept, no protecting signal: the SQL read model's `ACTIONABLE_MAIL`. */
export const isActionable = (
  d: Data,
  ws: string,
  m: Message,
  protecting: readonly string[],
): boolean => isConfident(d, ws, m) && !isKeptSender(d, ws, m) && !isGuarded(d, ws, m, protecting);

/** The messages a recommendation counted: the SQL read model's `where`. */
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

/**
 * The mail a list shows: the SQL read model's `where`. The cleanup filters leave out any group holding a protecting
 * signal on a decided message, sure or not.
 */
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

/** The groups that stay: the SQL read model's `having`. */
function stays(q: Pick<SenderGroupsQuery, "filter" | "confidence">, g: SenderGroup): boolean {
  if (q.confidence !== undefined && g.confidence !== q.confidence) return false;
  return q.filter === "unsubscribe" ? g.canUnsubscribe && !g.kept : true;
}

const sizeOf = (mail: readonly Message[]): number | null => {
  const sizes = mail.flatMap((m) => (m.size === undefined ? [] : [m.size]));
  return sizes.length === 0 ? null : sizes.reduce((sum, size) => sum + size, 0);
};

/** Every group of one account's type for the query, unsorted and unpaged. */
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
      return {
        key: k,
        domain: domainOf(d, ws, newest),
        senders: hashes.size,
        latestMessageId: newest.id,
        count: mail.length,
        firstReceivedAt: oldest.receivedAt,
        lastReceivedAt: newest.receivedAt,
        size: sizeOf(mail),
        suspicious: mail.some((m) => m.suspicious !== undefined),
        protecting,
        canUnsubscribe: mail.some((m) => m.hasListUnsubscribe),
        senderHash: one ? newest.senderHash : null,
        kept,
        opened,
        actionable: actionable.length,
        actionableSize: sizeOf(actionable),
        confidence: confidenceOf({
          protecting,
          kept,
          opened,
          unsure: mail.filter((m) => !isConfident(d, ws, m)).length,
        }),
      };
    })
    .filter((g) => stays(q, g));
}

/** The review lists' groups and summaries, built from the rows like the SQL aggregates do. */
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
              (listed?.actionableOnly !== true || isActionable(d, ws, m, listed.protectingSignals)),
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
