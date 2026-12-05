import type { MailboxFacts } from "@pochimail/cleanup/ports/mailbox-facts";
import { ok } from "@pochimail/kernel/result";
import { type Data, key } from "../in-memory-store-data.ts";
import { handledTest } from "./handled.ts";

/** The mailbox over time, built from the rows like the SQL read model: decided mail by type and UTC month, handled counted apart. */
export function monthlyCountsOver(
  data: () => Data,
): Pick<MailboxFacts, "monthlyCounts" | "classifiedCounts"> {
  return {
    monthlyCounts: async (ws, accountIds) => {
      const d = data();
      const handled = handledTest(d, ws);
      const counts = new Map<
        string,
        { category: string; month: string; emails: number; handled: number }
      >();
      for (const m of d.messages.values()) {
        if (
          m.workspaceId !== ws ||
          !accountIds.includes(m.accountId) ||
          !d.derived.has(key(ws, m.id))
        )
          continue;
        const month = m.receivedAt.slice(0, 7);
        const row = counts.get(`${m.category}|${month}`) ?? {
          category: m.category,
          month,
          emails: 0,
          handled: 0,
        };
        row.emails += 1;
        if (handled(m)) row.handled += 1;
        counts.set(`${m.category}|${month}`, row);
      }
      return ok([...counts.values()]);
    },
    classifiedCounts: async (ws, accountIds) => {
      const d = data();
      const decided = [...d.messages.values()].filter(
        (m) => m.workspaceId === ws && d.derived.has(key(ws, m.id)),
      );
      return ok(
        accountIds
          .map((accountId) => ({
            accountId,
            emails: decided.filter((m) => m.accountId === accountId).length,
          }))
          .filter((row) => row.emails > 0),
      );
    },
  };
}
