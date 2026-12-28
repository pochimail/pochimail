import { UNSURE_BELOW } from "@pochimail/kernel/confidence";
import { ok } from "@pochimail/kernel/result";
import type { ServiceReads } from "../ports/service-reads.ts";
import type { ServiceMail } from "./service-reads-contract.ts";

const distinct = (values: readonly string[]) => [...new Set(values)].sort();

const tally = (values: readonly string[]) =>
  Object.fromEntries(
    distinct(values).map((value) => [value, values.filter((each) => each === value).length]),
  );

export function createInMemoryServiceReads(mail: readonly ServiceMail[]): ServiceReads {
  return {
    services: async (ws, accountIds, q) => {
      const byDomain = new Map<string, ServiceMail[]>();
      for (const m of mail)
        if (
          m.workspaceId === ws &&
          accountIds.includes(m.accountId) &&
          !q.exceptDomains.includes(m.domain)
        )
          byDomain.set(m.domain, [...(byDomain.get(m.domain) ?? []), m]);
      return ok(
        [...byDomain.keys()].sort().map((domain) => {
          const sent = (byDomain.get(domain) ?? []).sort((a, b) =>
            a.receivedAt.localeCompare(b.receivedAt),
          );
          const newest = sent.at(-1) as ServiceMail;
          return {
            domain,
            emails: sent.length,
            opened: sent.filter((m) => m.opened).length,
            allSure: sent.every((m) => (m.confidence ?? 0) >= UNSURE_BELOW),
            accountMail: sent.some((m) => m.accountMail),
            categories: distinct(sent.map((m) => m.category)),
            documents: tally(
              sent.flatMap((m) => m.documents ?? []).flatMap((d) => (d.hidden ? [] : [d.kind])),
            ),
            years: tally(sent.map((m) => m.receivedAt.slice(0, 4))),
            months: tally(sent.map((m) => m.receivedAt.slice(5, 7))),
            firstReceivedAt: (sent[0] as ServiceMail).receivedAt,
            lastReceivedAt: newest.receivedAt,
            newest: { accountId: newest.accountId, messageId: newest.id },
          };
        }),
      );
    },
  };
}
