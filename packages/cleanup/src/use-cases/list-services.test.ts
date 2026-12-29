// Guards: a group list that shows another group's services, repeats or skips one between pages, or calls a single email yearly.
import { AccountId } from "@pochimail/kernel/ids";
import { unwrap } from "@pochimail/kernel/result";
import { describe, expect, it } from "vitest";
import { createInMemoryCleanup } from "../testing/in-memory-cleanup.ts";
import { createInMemoryServiceReads } from "../testing/in-memory-service-reads.ts";
import { idOf, WS_A } from "../testing/samples.ts";
import type { ServiceMail } from "../testing/service-reads-contract.ts";
import { ListServices, SERVICE_PAGE_SIZE, type ServiceFilter } from "./list-services.ts";

const ACCOUNT = unwrap(AccountId("acc-1"));

const mail = (n: number, domain: string, year = 2026): ServiceMail => ({
  id: idOf(n),
  workspaceId: WS_A,
  accountId: ACCOUNT,
  from: `security@${domain}`,
  domain,
  accountMail: true,
  category: "notification",
  receivedAt: `${year}-01-01T00:00:00.000Z`,
  confidence: 0.9,
});

const list = (sent: readonly ServiceMail[], offset = 0) => {
  const { uow } = createInMemoryCleanup();
  return new ListServices({
    uow: { ...uow, reads: { ...uow.reads, services: createInMemoryServiceReads(sent) } },
  })
    .execute(WS_A, [ACCOUNT], [], { level: "sign-in", show: "all", offset })
    .then(unwrap);
};

describe("service list", () => {
  it("pages through one group, busiest first", async () => {
    const domains = Array.from({ length: SERVICE_PAGE_SIZE + 1 }, (_, n) => `s${100 + n}.example`);
    const sent = [
      ...domains.map((domain, n) => mail(n + 1, domain)),
      mail(900, "s120.example"),
      { ...mail(901, "news.example"), accountMail: false, category: "newsletter" },
    ];

    const first = await list(sent);
    const rest = await list(sent, SERVICE_PAGE_SIZE);

    expect(first.total).toBe(domains.length);
    expect(first.services[0]?.domain).toBe("s120.example");
    expect([...first.services, ...rest.services].map((s) => s.domain).sort()).toEqual(domains);
  });

  it("filters by status, the most pressing one winning across accounts", async () => {
    const other = unwrap(AccountId("acc-2"));
    const { uow } = createInMemoryCleanup();
    const sent = [mail(1, "bank.example"), mail(2, "shop.example"), mail(3, "water.example")];
    const useCase = new ListServices({
      uow: { ...uow, reads: { ...uow.reads, services: createInMemoryServiceReads(sent) } },
    });
    for (const [accountId, domain, status] of [
      [ACCOUNT, "bank.example", "keep"],
      [other, "bank.example", "close"],
      [ACCOUNT, "shop.example", "change"],
    ] as const)
      unwrap(
        await uow.run(async (tx) =>
          tx.repositories.serviceChoices.save(WS_A, {
            accountId,
            domain,
            status,
            level: null,
            pinned: false,
          }),
        ),
      );
    const domainsShown = async (show: ServiceFilter) =>
      unwrap(
        await useCase.execute(WS_A, [ACCOUNT, other], [], { level: "sign-in", show, offset: 0 }),
      ).services.map((s) => s.domain);

    expect(await domainsShown("close")).toEqual(["bank.example"]);
    expect(await domainsShown("change")).toEqual(["shop.example"]);
    expect(await domainsShown("none")).toEqual(["water.example"]);
    expect(await domainsShown("all")).toHaveLength(3);
  });

  it("calls a sender yearly only once it has written again", async () => {
    const page = await list([
      mail(1, "once.example"),
      mail(2, "yearly.example", 2024),
      mail(3, "yearly.example", 2025),
    ]);

    expect(page.services.map((s) => [s.domain, s.onceAYear])).toEqual([
      ["yearly.example", true],
      ["once.example", false],
    ]);
  });
});
