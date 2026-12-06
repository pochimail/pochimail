import { describe, expect, it } from "vitest";
import {
  arrivalWindows,
  keepAccounts,
  markOpened,
  newSince,
  recordFinish,
  recordFinishes,
} from "./whats-new.ts";

const none = { personal: 0, transactional: 0, notification: 0, newsletter: 0, promotion: 0 };

describe("what is new since the last check", () => {
  // Guards: mail that arrived while the previous check was running counted as old, and a first scan called "new".
  it("counts from when the previous check began, and from nothing after a first scan", () => {
    const first = recordFinish({}, "a", 1_000);
    expect(first.a).toEqual({ since: null, startedAt: 1_000, opened: [] });
    expect(arrivalWindows(first, ["a"])).toEqual([]);
    const second = recordFinish(markOpened(first, ["a"], "newsletter"), "a", 5_000);
    expect(second.a).toEqual({ since: 1_000, startedAt: 5_000, opened: [] });
    expect(recordFinish(second, "a", 5_000)).toBe(second);
    expect(arrivalWindows(second, ["a"])).toEqual([{ accountId: "a", since: 1_000 }]);
  });

  // Guards: a headline total that differs from its rows and badges, unsorted mail dropped, or one account's opened section hiding another's.
  it("sums each account's new mail minus the sections it opened, unsorted mail included", () => {
    const checks = {
      a: { since: 1_000, startedAt: 5_000, opened: ["newsletter" as const] },
      b: { since: 2_000, startedAt: 6_000, opened: [] },
    };
    const news = newSince(checks, [
      { accountId: "a", types: { ...none, newsletter: 4, promotion: 2 }, unclassified: 1 },
      { accountId: "b", types: { ...none, newsletter: 3 }, unclassified: 0 },
    ]);
    expect(news).toEqual({
      since: 1_000,
      types: { newsletter: 3, promotion: 2 },
      unclassified: 1,
      total: 6,
    });
    const rows = Object.values(news?.types ?? {}).reduce((sum, n) => sum + n, 0);
    expect(rows + (news?.unclassified ?? 0)).toBe(news?.total);
  });

  // Guards: an empty "Done. 0 emails" headline, or a removed account still pointed out.
  it("says nothing when nothing is new and forgets removed accounts", () => {
    const checks = { a: { since: 1_000, startedAt: 5_000, opened: [] } };
    expect(newSince(checks, [{ accountId: "a", types: none, unclassified: 3 }])).toBeNull();
    expect(keepAccounts(checks, ["b"])).toEqual({});
    expect(keepAccounts(checks, ["a"])).toBe(checks);
  });

  // Guards: a removed account's last done event recorded again on every render, undoing keepAccounts in a loop.
  it("records finished checks only for accounts still known, and settles on a second pass", () => {
    const checks = { a: { since: null, startedAt: 1_000, opened: [] } };
    const seen = {
      a: { event: { phase: "done", startedAt: 5_000 }, at: 6_000 },
      gone: { event: { phase: "done", startedAt: 4_000 }, at: 7_000 },
    };
    const first = recordFinishes(checks, seen, ["a"]);
    expect(first.checks).toEqual({ a: { since: 1_000, startedAt: 5_000, opened: [] } });
    expect(first.finishedAt).toBe(6_000);
    const second = recordFinishes(first.checks, seen, ["a"]);
    expect(second.checks).toBe(first.checks);
    expect(second.finishedAt).toBeNull();
  });
});
