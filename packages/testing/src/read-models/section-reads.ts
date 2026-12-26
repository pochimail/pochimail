import { SENDER_CONFIDENCES } from "@pochimail/cleanup/policies/sender-confidence";
import type {
  ConfidenceTotals,
  SectionReads,
  UnattendedLimits,
} from "@pochimail/cleanup/ports/section-reads";
import type { MessageId } from "@pochimail/kernel/ids";
import { ok } from "@pochimail/kernel/result";
import type { Message } from "@pochimail/mailbox/model/message";
import { byText, type Data, key } from "../in-memory-store-data.ts";
import { decided, domainOf, groupKey, groupsOf, isActionable } from "./sender-groups.ts";

const WEEK = 7 * 86_400_000;

function unattendedTest(d: Data, ws: string, only: UnattendedLimits | undefined) {
  if (only === undefined) return () => true;
  const logged = new Set<string>(
    [...d.actionLog.values()]
      .filter((entry) => entry.workspaceId === ws)
      .flatMap((entry) => entry.command.messageIds),
  );
  return (m: Message) => {
    const received = Date.parse(m.receivedAt);
    return (
      (d.derived.get(key(ws, m.id))?.confidence ?? 0) >= only.minConfidence &&
      received > Date.parse(only.receivedAfter) &&
      received <= Date.parse(only.receivedUntil) &&
      !logged.has(m.id)
    );
  };
}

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
      const mayAct = unattendedTest(d, ws, q.unattended);
      return ok(
        decided(d, ws, accountId, q.category)
          .filter((m) => {
            const k = groupKey(domainOf(d, ws, m), m);
            return (
              keys.has(k) &&
              !q.except.includes(k) &&
              !q.except.includes(`s:${m.senderHash}`) &&
              isActionable(d, ws, m, q.protectingSignals) &&
              mayAct(m)
            );
          })
          .sort((a, b) => byText(b.receivedAt, a.receivedAt) || byText(a.id, b.id))
          .slice(0, Math.max(0, Math.floor(q.limit)))
          .map((m): MessageId => m.id),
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
