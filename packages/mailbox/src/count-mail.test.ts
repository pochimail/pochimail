// Guards: a wrong number or time at the choice of how far back to read, or a count paid for twice.
import { createCancelSource } from "@pochimail/kernel/common";
import { Offline } from "@pochimail/kernel/errors";
import type { AccountId } from "@pochimail/kernel/ids";
import { err, unwrap } from "@pochimail/kernel/result";
import { describe, expect, it } from "vitest";
import { sinceOfDepth } from "./policies/read-depth.ts";
import { createInMemoryHistory } from "./testing/in-memory-history.ts";
import { mailHistoryContract } from "./testing/mail-history-contract.ts";
import { makeIncoming } from "./testing/mailbox-repository-contract.ts";
import { CountMail, type MailCount } from "./use-cases/count-mail.ts";

mailHistoryContract(() => createInMemoryHistory());

const ACCOUNT = "acc-1" as AccountId;
const live = () => createCancelSource().signal;

function setup() {
  const history = createInMemoryHistory();
  let now = new Date("2026-12-31T15:00:00.000Z");
  const received = ["2026-12-20", "2026-12-10", "2026-11-05", "2026-02-01", "2020-01-01"];
  history.deliver(
    ...received.map((date, n) => makeIncoming(n, { receivedAt: `${date}T08:00:00.000Z` })),
  );
  const counting = new CountMail({
    historyOf: () => history.provider,
    clock: { now: () => now },
  });
  return {
    history,
    ask: async (cursor = null as Parameters<typeof counting.execute>[0]["cursor"]) =>
      unwrap(await counting.execute({ accountId: ACCOUNT, cursor }, live())),
    tomorrow: () => {
      now = new Date("2027-01-01T15:00:00.000Z");
    },
  };
}

async function finished(ask: () => Promise<MailCount>) {
  let answer = await ask();
  for (let guard = 0; !answer.done && guard < 10; guard++) answer = await ask();
  return answer;
}

const figures = ({ depths }: MailCount) => depths.map((d) => [d.depth, d.count, d.minutes]);

describe("CountMail", () => {
  it("settles short depths first and asks nothing more once done", async () => {
    const { ask, history } = setup();
    const first = await ask();
    expect(first.done).toBe(false);
    expect(first.depths.map((d) => d.final)).toEqual([false, false, false, false, false, false]);
    expect((await ask()).depths.map((d) => d.final)).toEqual([
      true,
      true,
      true,
      false,
      false,
      false,
    ]);
    await finished(ask);
    const requests = history.countRequests();
    expect(figures(await ask())).toEqual([
      [1, 2, 1],
      [3, 3, 2],
      [6, 3, 2],
      [12, 4, 2],
      [36, 4, 2],
      [null, 5, 3],
    ]);
    expect(history.countRequests()).toBe(requests);
  });

  it("counts again on another day", async () => {
    const { ask, history, tomorrow } = setup();
    await finished(ask);
    const requests = history.countRequests();
    tomorrow();
    await ask();
    expect(history.countRequests()).toBeGreaterThan(requests);
  });

  it("counts only what reading further back would add", async () => {
    const { ask, history } = setup();
    const cursor = history.provider.readingFrom(null, "2026-11-30T00:00:00.000Z");
    const answer = await finished(() => ask(cursor));
    expect(answer.read).toEqual({ since: "2026-11-30T00:00:00.000Z" });
    expect(answer.depths.map((d) => d.count)).toEqual([0, 1, 1, 2, 2, 3]);
  });

  it("asks the provider nothing once everything is read", async () => {
    const { ask, history } = setup();
    const answer = await ask(history.provider.readingFrom(null, null));
    expect(answer.done).toBe(true);
    expect(answer.depths.every((d) => d.count === 0 && d.final)).toBe(true);
    expect(history.countRequests()).toBe(0);
  });

  it("returns the provider's error and keeps nothing of it", async () => {
    const history = createInMemoryHistory();
    history.deliver(makeIncoming(1));
    let down = true;
    const counting = new CountMail<Offline>({
      historyOf: () => ({
        ...history.provider,
        countSince: async (since, page, signal) =>
          down ? err(new Offline()) : history.provider.countSince(since, page, signal),
      }),
      clock: { now: () => new Date("2026-01-02T00:00:00.000Z") },
    });
    const ask = () => counting.execute({ accountId: ACCOUNT, cursor: null }, live());
    const failed = await ask();
    expect(failed.ok ? null : failed.error).toBeInstanceOf(Offline);
    down = false;
    expect(unwrap(await ask()).depths.at(-1)).toMatchObject({ count: 1, final: true });
  });
});

describe("sinceOfDepth", () => {
  it.each([
    ["2027-03-31T23:00:00.000Z", 1, "2027-02-28T00:00:00.000Z"],
    ["2027-01-15T08:00:00.000Z", 3, "2026-10-15T00:00:00.000Z"],
    ["2028-02-29T08:00:00.000Z", 12, "2027-02-28T00:00:00.000Z"],
  ] as const)("goes back by whole months from %s", (now, depth, since) => {
    expect(sinceOfDepth(depth, new Date(now))).toBe(since);
  });
});
