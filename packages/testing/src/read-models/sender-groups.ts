import {
  type ReviewFilter,
  ATTENTION_SIGNALS_BY_FILTER as SIGNAL,
} from "@pochimail/cleanup/policies/review-filters";
import type {
  MailboxFacts,
  SenderGroup,
  SenderGroupSort,
  SenderGroupsQuery,
} from "@pochimail/cleanup/ports/mailbox-facts";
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

export const isSure = (d: Data, ws: string, m: Message, kind: string): boolean =>
  (d.signals.get(key(ws, m.id, kind))?.confidence ?? 0) >= UNSURE_BELOW;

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
      return (d.derived.get(key(ws, m.id))?.confidence ?? 0) >= UNSURE_BELOW;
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
          .filter((m) => q.protectingSignals.some((kind) => d.signals.has(key(ws, m.id, kind))))
          .map((m) => groupKey(domainOf(d, ws, m), m))
      : [],
  );
  return all.filter(
    (m) => counted(d, ws, m, q.filter) && !held.has(groupKey(domainOf(d, ws, m), m)),
  );
}

/** The groups that stay: the SQL read model's `having`. */
function stays(filter: ReviewFilter | undefined, g: SenderGroup): boolean {
  return filter === "unsubscribe" ? g.canUnsubscribe && !g.kept : true;
}

/** Every group of one account's type for the query, unsorted and unpaged. */
function groupsOf(d: Data, ws: string, accountId: string, q: SenderGroupsQuery): SenderGroup[] {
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
      const sizes = mail.flatMap((m) => (m.size === undefined ? [] : [m.size]));
      const hashes = new Set(mail.map((m) => m.senderHash));
      const one = hashes.size === 1;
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
        senderHash: one ? newest.senderHash : null,
        kept:
          one &&
          newest.senderHash !== "" &&
          [...d.keepRules.values()].some(
            (r) =>
              r.workspaceId === ws &&
              r.accountId === accountId &&
              r.senderHash === newest.senderHash,
          ),
      };
    })
    .filter((g) => stays(q.filter, g));
}

/** The review lists' groups and summaries, built from the rows like the SQL aggregates do. */
export function senderGroupsOver(
  data: () => Data,
): Pick<
  MailboxFacts,
  "senderGroups" | "emailsMatching" | "messageIdsOfSenders" | "typeSummary" | "unindexedSenders"
> {
  return {
    senderGroups: async (ws, accountId, q) =>
      ok(
        groupsOf(data(), ws, accountId, q)
          .sort((a, b) => SORTS[q.sort](a, b) || byText(a.key, b.key))
          .slice(q.offset, q.offset + Math.max(1, Math.floor(q.limit))),
      ),
    emailsMatching: async (ws, accountIds, q) => {
      const groups = accountIds.flatMap((accountId) =>
        groupsOf(data(), ws, accountId, { ...q, sort: "name", limit: 1, offset: 0 }),
      );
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
