import { SENDER_CONFIDENCES } from "@pochimail/cleanup/policies/sender-confidence";
import type { ConfidenceTotals, SectionReads } from "@pochimail/cleanup/ports/section-reads";
import type { MessageId } from "@pochimail/kernel/ids";
import { ok } from "@pochimail/kernel/result";
import { fakeSenderHash } from "@pochimail/kernel/testing/fake-sender-hash";
import type { Message } from "@pochimail/mailbox/model/message";
import { byText, type Data } from "../in-memory-store-data.ts";
import { handledTest } from "./handled.ts";
import {
  decided,
  domainOf,
  groupKey,
  groupsOf,
  isActionable,
  isGuarded,
  isOwn,
} from "./sender-groups.ts";

const WEEK = 7 * 86_400_000;

const loggedIds = (d: Data, ws: string): ReadonlySet<string> =>
  new Set(
    [...d.actionLog.values()]
      .filter(
        (entry) =>
          entry.workspaceId === ws &&
          (entry.command.kind !== "unsubscribe" || entry.outcome === "applied"),
      )
      .flatMap((entry) => entry.command.messageIds),
  );

export function sectionReadsOver(data: () => Data): SectionReads {
  return {
    confidenceTotals: async (ws, accountIds, q) => {
      const d = data();
      const groups = accountIds.flatMap((accountId) => {
        const out = (key: string) =>
          q.except.some((each) => each.accountId === accountId && each.key === key);
        const left = decided(d, ws, accountId, q.category).filter(
          (m) => !out(groupKey(domainOf(d, ws, m), m)) && !out(`s:${m.senderHash}`),
        );
        return groupsOf(d, ws, accountId, q).flatMap((g) => {
          const mail = left.filter((m) => groupKey(domainOf(d, ws, m), m) === g.key);
          if (mail.length === 0) return [];
          const sizes = mail.flatMap((m) => (m.size === undefined ? [] : [m.size]));
          return [
            {
              ...g,
              count: mail.length,
              size: sizes.length === 0 ? null : sizes.reduce((sum, size) => sum + size, 0),
              canUnsubscribe: mail.some((m) => m.hasOneClickUnsubscribe),
            },
          ];
        });
      });
      const totalsOf = (confidence: string): ConfidenceTotals => {
        const of = groups.filter((g) => g.confidence === confidence);
        const sizes = of.flatMap((g) => (g.size === null ? [] : [g.size]));
        return {
          senders: of.length,
          emails: of.reduce((sum, g) => sum + g.count, 0),
          size: sizes.length === 0 ? null : sizes.reduce((sum, size) => sum + size, 0),
          unsubscribable: of.filter((g) => g.canUnsubscribe && !g.kept).length,
        };
      };
      return ok(
        Object.fromEntries(SENDER_CONFIDENCES.map((c) => [c, totalsOf(c)])) as Record<
          (typeof SENDER_CONFIDENCES)[number],
          ConfidenceTotals
        >,
      );
    },
    messageIdsOfConfidence: async (ws, accountId, q) => {
      const d = data();
      const keys = new Set(
        groupsOf(d, ws, accountId, q)
          .filter((g) => g.confidence === q.confidence)
          .map((g) => g.key),
      );
      return ok(
        decided(d, ws, accountId, q.category)
          .filter((m) => {
            const k = groupKey(domainOf(d, ws, m), m);
            return (
              keys.has(k) &&
              !q.except.includes(k) &&
              !q.except.includes(`s:${m.senderHash}`) &&
              isActionable(d, ws, m, q.protectingSignals)
            );
          })
          .sort((a, b) => byText(b.receivedAt, a.receivedAt) || byText(a.id, b.id))
          .slice(0, Math.max(0, Math.floor(q.limit)))
          .map((m): MessageId => m.id),
      );
    },
    messageIdsOfAcceptedSender: async (ws, accountId, q) => {
      const d = data();
      const logged = loggedIds(d, ws);
      const after = (receivedAt: string, at: string) => Date.parse(receivedAt) > Date.parse(at);
      const writtenAfter = q.onlyIfWrittenAfter;
      const triggered =
        writtenAfter === undefined ||
        [...d.messages.values()].some(
          (m) =>
            m.workspaceId === ws &&
            m.accountId === accountId &&
            m.senderHash === q.senderHash &&
            after(m.receivedAt, writtenAfter),
        );
      if (!triggered || q.senderHash === "") return ok([]);
      return ok(
        decided(d, ws, accountId)
          .filter(
            (m) =>
              m.senderHash === q.senderHash &&
              after(m.receivedAt, q.since) &&
              m.category !== undefined &&
              !q.exceptCategories.includes(m.category) &&
              !logged.has(m.id) &&
              !isOwn(d, ws, m) &&
              isActionable(d, ws, m, q.protectingSignals),
          )
          .sort((a, b) => byText(b.receivedAt, a.receivedAt) || byText(a.id, b.id))
          .slice(0, Math.max(0, Math.floor(q.limit)))
          .map((m): MessageId => m.id),
      );
    },
    askableSender: async (ws, accountIds, q) => {
      const d = data();
      const handled = handledTest(d, ws);
      const logged = loggedIds(d, ws);
      const senders = new Map<string, Message[]>();
      for (const m of d.messages.values()) {
        const wanted =
          m.workspaceId === ws &&
          accountIds.includes(m.accountId) &&
          m.senderHash !== "" &&
          !isOwn(d, ws, m) &&
          (q.only === undefined || m.senderHash === q.only);
        if (!wanted) continue;
        const sender = `${m.accountId} ${m.senderHash}`;
        senders.set(sender, [...(senders.get(sender) ?? []), m]);
      }
      const askable = [...senders].flatMap(([sender, mail]) => {
        const stats = [...d.senders.values()].some(
          (s) =>
            s.workspaceId === ws &&
            `${s.accountId} ${fakeSenderHash(s.accountId, s.address)}` === sender &&
            s.repliedCount > 0,
        );
        const open = mail
          .filter(
            (m) => !handled(m) && !logged.has(m.id) && isActionable(d, ws, m, q.protectingSignals),
          )
          .sort((a, b) => byText(b.receivedAt, a.receivedAt) || byText(a.id, b.id));
        const [newest] = open;
        const refused =
          stats ||
          newest === undefined ||
          open.length < q.min ||
          q.except.some((each) => `${each.accountId} ${each.senderHash}` === sender) ||
          mail.some(
            (m) =>
              m.opened ||
              m.category === undefined ||
              !q.categories.includes(m.category) ||
              isGuarded(d, ws, m, q.protectingSignals),
          ) ||
          !mail.some((m) => Date.parse(m.receivedAt) > Date.parse(q.newestAfter));
        const domain = newest && domainOf(d, ws, newest);
        if (refused || !domain) return [];
        return [
          {
            accountId: newest.accountId,
            senderHash: newest.senderHash,
            domain,
            newestMessageId: newest.id,
            emails: open.length,
            canUnsubscribe: newest.hasOneClickUnsubscribe === true,
          },
        ];
      });
      askable.sort(
        (a, b) =>
          b.emails - a.emails ||
          byText(a.accountId, b.accountId) ||
          byText(a.senderHash, b.senderHash),
      );
      return ok(askable[0]);
    },
    senderMail: async (ws, senders) => {
      const d = data();
      const mail = [...d.messages.values()].filter((m) => m.workspaceId === ws);
      return ok(
        senders.flatMap(({ accountId, senderHash, after }) => {
          const own = mail.filter((m) => m.accountId === accountId && m.senderHash === senderHash);
          const domain = own.map((m) => domainOf(d, ws, m)).find(Boolean);
          const [firstAfter] = own
            .filter((m) => Date.parse(m.receivedAt) > Date.parse(after))
            .map((m) => m.receivedAt)
            .sort(byText);
          return domain
            ? [{ accountId, senderHash, domain, ...(firstAfter ? { firstAfter } : {}) }]
            : [];
        }),
      );
    },
    weeklyVolume: async (ws, accountId, q) => {
      const d = data();
      const weeks = Math.max(1, Math.floor(q.weeks));
      const counts = Array.from({ length: weeks }, () => 0);
      for (const m of decided(d, ws, accountId, q.category)) {
        if (groupKey(domainOf(d, ws, m), m) !== q.key) continue;
        const ago = Math.floor((q.now.getTime() - Date.parse(m.receivedAt)) / WEEK);
        if (ago >= 0 && ago < weeks) counts[weeks - 1 - ago] = (counts[weeks - 1 - ago] ?? 0) + 1;
      }
      return ok(counts);
    },
  };
}
