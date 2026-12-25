import { ruleTypeOfBatch } from "@pochimail/actions/policies/accepted-rules";
import type { MailboxFacts } from "@pochimail/cleanup/ports/mailbox-facts";
import { ok } from "@pochimail/kernel/result";
import { type Data, key } from "../in-memory-store-data.ts";

export function recentCountsOver(data: () => Data): Pick<MailboxFacts, "recentCounts"> {
  return {
    recentCounts: async (ws, accountIds, since) => {
      const d = data();
      const wanted = new Set<string>(accountIds);
      let received = 0;
      for (const m of d.messages.values())
        if (m.workspaceId === ws && wanted.has(m.accountId) && m.receivedAt >= since) received++;
      const logs = [...d.actionLog.values()].filter((l) => l.workspaceId === ws);
      const restored = new Map<string, number>();
      for (const l of logs.filter((l) => l.outcome === "undone"))
        restored.set(l.actionId, (restored.get(l.actionId) ?? 0) + l.command.messageIds.length);
      const counts = { received, archived: 0, autoArchived: 0, trashed: 0, unsubscribed: 0 };
      for (const l of logs) {
        const owner = d.actionLogAccount.get(key(ws, l.id));
        if (l.outcome !== "applied" || l.at < since) continue;
        if (owner === undefined || !wanted.has(owner)) continue;
        const back = Math.min(restored.get(l.actionId) ?? 0, l.command.messageIds.length);
        restored.set(l.actionId, (restored.get(l.actionId) ?? 0) - back);
        const emails = l.command.messageIds.length - back;
        if (l.command.kind === "archive") {
          const by = ruleTypeOfBatch(l.batchId ?? "") === undefined ? "archived" : "autoArchived";
          counts[by] += emails;
        }
        if (l.command.kind === "trash") counts.trashed += emails;
        if (l.command.kind === "unsubscribe") counts.unsubscribed += 1;
      }
      return ok(counts);
    },
  };
}
