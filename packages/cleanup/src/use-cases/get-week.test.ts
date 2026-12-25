import type { AccountId } from "@pochimail/kernel/ids";
import { ok, unwrap } from "@pochimail/kernel/result";
import { describe, expect, it } from "vitest";
import { createInMemoryCleanup } from "../testing/in-memory-cleanup.ts";
import { ACCOUNT_1, WS_A } from "../testing/samples.ts";
import { GetWeek } from "./get-week.ts";

const clock = { now: () => new Date("2026-12-06T12:00:00.000Z") };

function week() {
  const cleanup = createInMemoryCleanup();
  const asked: { ids: readonly AccountId[]; since: string }[] = [];
  const counts = { received: 214, archived: 30, autoArchived: 5, trashed: 12, unsubscribed: 3 };
  const uow = {
    ...cleanup.uow,
    reads: {
      ...cleanup.uow.reads,
      mailboxFacts: {
        ...cleanup.uow.reads.mailboxFacts,
        accountIds: async () => ok([ACCOUNT_1, "acc-2" as AccountId]),
        recentCounts: async (_ws: unknown, ids: readonly AccountId[], since: string) => {
          asked.push({ ids, since });
          return ok(counts);
        },
      },
    },
  };
  return { asked, counts, getWeek: new GetWeek({ uow, clock }) };
}

describe("GetWeek", () => {
  // Guards: "This week" counting from the wrong instant, or another account's mail under one account.
  it("reads the seven days ending now over the selected accounts", async () => {
    const { asked, counts, getWeek } = week();
    expect(unwrap(await getWeek.execute(WS_A, ACCOUNT_1))).toEqual(counts);
    expect(unwrap(await getWeek.execute(WS_A))).toEqual(counts);
    expect(asked).toEqual([
      { ids: [ACCOUNT_1], since: "2026-11-29T12:00:00.000Z" },
      { ids: [ACCOUNT_1, "acc-2"], since: "2026-11-29T12:00:00.000Z" },
    ]);
  });
});
