// Guards: an overview that lists your own domain or people as services, or drops an empty group.
import { AccountId } from "@pochimail/kernel/ids";
import { unwrap } from "@pochimail/kernel/result";
import { describe, expect, it } from "vitest";
import { createInMemoryCleanup } from "../testing/in-memory-cleanup.ts";
import { createInMemoryServiceReads } from "../testing/in-memory-service-reads.ts";
import { idOf, WS_A } from "../testing/samples.ts";
import type { ServiceMail } from "../testing/service-reads-contract.ts";
import { GetServiceOverview } from "./get-service-overview.ts";

const ACCOUNT = unwrap(AccountId("acc-1"));

const mail = (n: number, domain: string, over: Partial<ServiceMail> = {}): ServiceMail => ({
  id: idOf(n),
  workspaceId: WS_A,
  accountId: ACCOUNT,
  from: `news@${domain}`,
  domain,
  accountMail: false,
  category: "notification",
  receivedAt: `2026-01-${String(n).padStart(2, "0")}T00:00:00.000Z`,
  confidence: 0.9,
  ...over,
});

describe("service overview", () => {
  it("counts each level, busiest first, without free mail or your own domain", async () => {
    const bank = [1, 2, 3, 4, 5].map((n) =>
      mail(n + 10, `shop${n}.example`, { accountMail: true }),
    );
    const { uow } = createInMemoryCleanup();
    const overview = new GetServiceOverview({
      uow: {
        ...uow,
        reads: {
          ...uow.reads,
          services: createInMemoryServiceReads([
            ...bank,
            mail(1, "shop3.example", { accountMail: true }),
            mail(2, "gmail.com", { accountMail: true }),
            mail(3, "corp.example", { accountMail: true }),
            mail(4, "friend.example", { category: "personal" }),
          ]),
        },
      },
    });
    const groups = unwrap(await overview.execute(WS_A, [ACCOUNT], ["me@mail.corp.example"]));

    expect(groups.map((g) => [g.level, g.count])).toEqual([
      ["sign-in", 5],
      ["money", 0],
      ["official", 0],
      ["contracts", 0],
      ["paid", 0],
      ["look", 0],
      ["mail", 0],
    ]);
    expect(groups[0]?.samples.map((s) => s.domain)).toEqual([
      "shop3.example",
      "shop1.example",
      "shop2.example",
      "shop4.example",
    ]);
  });
});
