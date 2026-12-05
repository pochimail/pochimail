import { StorageError } from "@pochimail/kernel/errors";
import { err, ok, unwrap } from "@pochimail/kernel/result";
import { describe, expect, it } from "vitest";
import { MAILBOX_MONTHS } from "../policies/mailbox-months.ts";
import type { MonthlyCount } from "../ports/mailbox-facts.ts";
import { createInMemoryCleanup } from "../testing/in-memory-cleanup.ts";
import { ACCOUNT_1, WS_A } from "../testing/samples.ts";
import { GetMailboxProfile } from "./get-mailbox-profile.ts";

const clock = { now: () => new Date("2026-12-04T12:00:00.000Z") };

async function profile(rows: readonly MonthlyCount[], classified = 1) {
  const cleanup = createInMemoryCleanup();
  await cleanup.seed({
    1: { category: "promotion", message: { size: 700 } },
    2: { category: "promotion", message: { size: 100 } },
  });
  const { mailboxFacts } = cleanup.uow.reads;
  const uow = {
    ...cleanup.uow,
    reads: {
      ...cleanup.uow.reads,
      mailboxFacts: {
        ...mailboxFacts,
        monthlyCounts: async () => ok(rows),
        classifiedCounts: async () => ok([{ accountId: ACCOUNT_1, emails: classified }]),
      },
    },
  };
  return unwrap(await new GetMailboxProfile({ uow, clock }).execute(WS_A, ACCOUNT_1));
}

describe("GetMailboxProfile", () => {
  // Guards: a window that is not the 24 months ending now, so every trend and the growth line drift.
  it("covers the window ending with the current month", async () => {
    const { months } = await profile([]);
    expect(months).toHaveLength(MAILBOX_MONTHS);
    expect(months.at(0)).toBe("2025-01");
    expect(months.at(-1)).toBe("2026-12");
  });

  // Guards: mail older than the window dropping out of a type's total, or landing in a month it did not arrive in.
  it("keeps older mail in the totals only and puts each month's arrivals in its own slot", async () => {
    const { categories } = await profile([
      { category: "promotion", month: "2019-03", emails: 40, handled: 10 },
      { category: "promotion", month: "2026-11", emails: 5, handled: 1 },
      { category: "promotion", month: "2026-12", emails: 2, handled: 0 },
      { category: "personal", month: "2026-12", emails: 3, handled: 0 },
    ]);
    const promotion = categories.find((row) => row.category === "promotion");
    expect(promotion).toMatchObject({ emails: 47, handled: 11 });
    expect(promotion?.monthly.at(-2)).toBe(5);
    expect(promotion?.monthly.at(-1)).toBe(2);
    expect(promotion?.monthly.reduce((a, b) => a + b, 0)).toBe(7);
    expect(categories.find((row) => row.category === "personal")?.emails).toBe(3);
  });

  // Guards: mail dated in the future (a wrong sender clock) vanishing from the trend.
  it("counts mail dated after this month in the last month", async () => {
    const { categories } = await profile([
      { category: "promotion", month: "2027-02", emails: 4, handled: 0 },
    ]);
    expect(categories[0]?.monthly.at(-1)).toBe(4);
    expect(categories[0]?.emails).toBe(4);
  });

  // Guards: an account row counting stored mail while the headline counts classified mail.
  it("lists each account with its classified emails and the size it stores", async () => {
    const { accounts } = await profile([], 1);
    expect(accounts).toEqual([{ accountId: ACCOUNT_1, emails: 1, size: 800 }]);
  });

  // Guards: an account switch that reads the other accounts' mail, or a failed read answered as an empty mailbox.
  it("reads only the selected account and passes a failed read on instead of an empty profile", async () => {
    const cleanup = createInMemoryCleanup();
    await cleanup.seed({ 1: { category: "promotion" } });
    const { mailboxFacts } = cleanup.uow.reads;
    const asked: (readonly string[])[] = [];
    const using = (facts: Partial<typeof mailboxFacts>) => ({
      ...cleanup.uow,
      reads: { ...cleanup.uow.reads, mailboxFacts: { ...mailboxFacts, ...facts } },
    });
    const failure = new StorageError("read failed");

    const spied = using({
      monthlyCounts: async (_ws, ids) => {
        asked.push(ids);
        return ok([]);
      },
    });
    unwrap(await new GetMailboxProfile({ uow: spied, clock }).execute(WS_A, ACCOUNT_1));
    expect(asked).toEqual([[ACCOUNT_1]]);
    unwrap(await new GetMailboxProfile({ uow: spied, clock }).execute(WS_A, "acc-other" as never));
    expect(asked.at(-1)).toEqual([]);

    for (const broken of [
      using({ accountIds: async () => err(failure) }),
      using({ monthlyCounts: async () => err(failure) }),
      using({ figures: async () => err(failure) }),
    ])
      expect(await new GetMailboxProfile({ uow: broken, clock }).execute(WS_A)).toEqual(
        err(failure),
      );
  });
});
