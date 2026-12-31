import type { AccountReader } from "@pochimail/accounts/ports/account-repository";
import type { DerivedReader } from "@pochimail/classification/ports/derived-repository";
import type { SignalFactsSource } from "@pochimail/classification/ports/message-source";
import { EvaluateSignals } from "@pochimail/classification/use-cases/evaluate-signals";
import type { MailboxFacts, SenderReads } from "@pochimail/cleanup/ports/mailbox-facts";
import { ok } from "@pochimail/kernel/result";
import type { MessageReader } from "@pochimail/mailbox/ports/message-repository";
import type { leftSenderMailOver, ownMailOver } from "./handled.ts";

type Reads = {
  readonly signalFacts: SignalFactsSource;
  readonly accounts: AccountReader;
  readonly messages: MessageReader;
  readonly derived: DerivedReader;
  readonly figures: MailboxFacts["figures"];
  readonly handled: Pick<MailboxFacts, "handledAmong">;
  readonly attention: Pick<MailboxFacts, "attention">;
  readonly monthly: Pick<MailboxFacts, "monthlyCounts" | "classifiedCounts">;
  readonly recent: Pick<MailboxFacts, "recentCounts">;
  readonly senderGroups: SenderReads;
  readonly leftSenderMail: ReturnType<typeof leftSenderMailOver>;
  readonly ownMail: ReturnType<typeof ownMailOver>;
};

export function mailboxFactsOver(reads: Reads): MailboxFacts {
  const evaluate = new EvaluateSignals({
    signalFacts: reads.signalFacts,
  });
  return {
    async accountIds(ws) {
      const accounts = await reads.accounts.list(ws);
      return accounts.ok ? ok(accounts.value.map((a) => a.id)) : accounts;
    },
    async query(ws, q) {
      const page = await reads.messages.query(ws, q);
      if (!page.ok) return page;
      const ids = page.value.items.map((m) => m.id);
      const left = await reads.leftSenderMail(ws, ids);
      if (!left.ok) return left;
      const own = await reads.ownMail(ws, ids);
      if (!own.ok) return own;
      return ok({
        items: page.value.items.map((m) => ({
          id: m.id,
          senderHash: m.senderHash,
          own: own.value.has(m.id),
          category: m.category,
          receivedAt: m.receivedAt,
          opened: m.opened,
          hasListUnsubscribe: m.hasListUnsubscribe,
          hasOneClickUnsubscribe: m.hasOneClickUnsubscribe === true && !left.value.has(m.id),
          ...(m.size === undefined ? {} : { size: m.size }),
          ...(m.savedCount === undefined ? {} : { savedCount: m.savedCount }),
          ...(m.savedSize === undefined ? {} : { savedSize: m.savedSize }),
        })),
        nextCursor: page.value.nextCursor,
      });
    },
    latestSequence: (ws, accountId) => reads.messages.latestSequence(ws, accountId),
    figures: (ws, accountIds) => reads.figures(ws, accountIds),
    ...reads.senderGroups,
    ...reads.handled,
    ...reads.attention,
    ...reads.monthly,
    ...reads.recent,
    async decisions(ws, ids) {
      const found = await reads.derived.listForMessages(ws, ids);
      return found.ok
        ? ok(
            found.value.map((d) => ({
              messageId: d.messageId,
              reason: d.reason,
              confidence: d.confidence,
            })),
          )
        : found;
    },
    async signals(ws, accountId, ids, now) {
      const found = await evaluate.execute({ workspaceId: ws, accountId, messageIds: ids }, now);
      return found.ok
        ? ok(
            found.value.map((s) => ({
              messageId: s.messageId,
              kind: s.kind,
              confidence: s.confidence,
            })),
          )
        : found;
    },
  };
}
