import { ATTENTION_SIGNALS_BY_FILTER as SIGNAL } from "@pochimail/cleanup/policies/review-filters";
import type { MailboxFacts } from "@pochimail/cleanup/ports/mailbox-facts";
import { UNSURE_BELOW } from "@pochimail/kernel/confidence";
import { ok } from "@pochimail/kernel/result";
import type { Data } from "../in-memory-store-data.ts";
import { decided, domainOf, groupKey, isSure } from "./sender-groups.ts";

export function attentionOver(data: () => Data): Pick<MailboxFacts, "attention"> {
  return {
    attention: async (ws, accountIds) => {
      const d = data();
      const mail = accountIds.flatMap((accountId) => decided(d, ws, accountId));
      const shown = new Set(mail.map((m) => m.id));
      const signals: Record<string, number> = {};
      for (const s of d.signals.values())
        if (s.workspaceId === ws && shown.has(s.messageId) && s.confidence >= UNSURE_BELOW)
          signals[s.kind] = (signals[s.kind] ?? 0) + 1;
      const waiting = new Set<string>();
      let toReview = 0;
      let oldest: string | null = null;
      for (const m of mail) {
        const needs = isSure(d, ws, m, SIGNAL.waiting);
        const important = isSure(d, ws, m, SIGNAL.important);
        if (needs && !important) waiting.add(`${m.accountId}|${groupKey(domainOf(d, ws, m), m)}`);
        if (needs || important || isSure(d, ws, m, SIGNAL.deadlines)) toReview += 1;
        if (needs && (oldest === null || m.receivedAt < oldest)) oldest = m.receivedAt;
      }
      return ok({ signals, waiting: waiting.size, toReview, oldestWaitingAt: oldest });
    },
  };
}
