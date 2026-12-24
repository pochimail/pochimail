import { describe, expect, it } from "vitest";
import type { Move } from "#renderer/lib/moves.ts";
import type { OverviewData } from "./overview-state.ts";
import { planItems, todayPlan } from "./plan-view.ts";

const base: OverviewData = {
  scanned: 1000,
  toReview: 0,
  waiting: 0,
  deadlines: 0,
  important: 0,
  oldestWaitingDays: 0,
  figures: {
    archived: 0,
    savedCount: 0,
    savedSize: 0,
    deletableSize: 0,
    unsubscribed: 0,
    totalSize: 0,
    mailboxSize: 0,
  },
};
const busy: OverviewData = { ...base, waiting: 3, oldestWaitingDays: 9, important: 2 };
const move = (type: Move["type"], act: Move["act"], emails: number): Move => ({
  type,
  act,
  emails,
  senders: 2,
  unsubscribable: 1,
  sizeBytes: null,
});
const moves = [
  move("newsletter", "unsubscribe", 654),
  move("promotion", "trash", 300),
  move("notification", "archive", 96),
];
const returning = { returning: true, scanning: false, read: 0, unsorted: 0, sorted: 1000 };
const first = { ...returning, returning: false };

describe("planItems", () => {
  // Guards: a clean-up outranking a person waiting, or an order that differs from the Clean up page.
  it("ranks mail that needs you first, then the moves in the order Clean up lists them", () => {
    expect(planItems(busy, moves).map((item) => item.id)).toEqual([
      "waiting",
      "important",
      "newsletter",
      "promotion",
      "notification",
    ]);
  });

  // Guards: a row for something that is not there, announcing a 0 as news.
  it("leaves out what has a count of zero", () => {
    expect(planItems(base, [])).toEqual([]);
  });

  // Guards: the oldest wait being lost, so Pochi cannot give the reason.
  it("carries the oldest wait on the waiting row", () => {
    expect(planItems(busy, moves)[0]).toMatchObject({ id: "waiting", count: 3, oldestDays: 9 });
  });
});

describe("todayPlan", () => {
  // Guards: the first view starting with a person's mail instead of an undoable clean-up, or repeating it in the plan.
  it("before Pochi has acted, points to the first clean-up and leaves it out of the plan", () => {
    const today = todayPlan(busy, moves, first);
    expect(today.line).toEqual({ kind: "first", emails: 1000 });
    expect(today.lead?.id).toBe("newsletter");
    expect(today.items.map((item) => item.id)).toEqual([
      "waiting",
      "important",
      "promotion",
      "notification",
    ]);
  });

  // Guards: a first view with nothing to point to.
  it("points to the top row when only mail that needs you is found", () => {
    const today = todayPlan({ ...base, waiting: 2 }, [], first);
    expect(today.lead?.id).toBe("waiting");
    expect(today.items).toEqual([]);
  });

  // Guards: Pochi's headline repeating a plan row, or leading with a clean-up while people wait.
  it("after Pochi has acted, leads with the first row that needs you, and that row leaves the plan", () => {
    const today = todayPlan(busy, moves, returning);
    expect(today.line).toMatchObject({ kind: "lead", item: { id: "waiting", count: 3 } });
    expect(today.lead?.id).toBe("waiting");
    expect(today.items.map((item) => item.id)).not.toContain("waiting");
    expect(today.items).toHaveLength(4);
  });

  // Guards: no action under Pochi's line when only clean-ups are left.
  it("leads with the first clean-up when nothing needs you", () => {
    const today = todayPlan({ ...busy, waiting: 0, important: 0 }, moves, returning);
    expect(today.line).toMatchObject({ kind: "lead", item: { id: "newsletter" } });
    expect(today.items.map((item) => item.id)).toEqual(["promotion", "notification"]);
  });

  // Guards: "Nothing needs you" while the first scan is still reading, which is a guess.
  it("says it is still checking while a scan runs and has found nothing", () => {
    expect(todayPlan(base, [], { ...returning, scanning: true }).line).toEqual({
      kind: "checking",
    });
    expect(todayPlan(base, [], returning)).toEqual({
      line: { kind: "quiet" },
      lead: undefined,
      items: [],
    });
  });

  // Guards: "Nothing needs you today", "I read all N emails" or a lead while mail still has no type.
  it("says it is still sorting, with no lead and the whole plan, while mail has no type", () => {
    const sorting = { ...returning, unsorted: 360 };
    expect(todayPlan(base, [], sorting)).toEqual({
      line: { kind: "sorting", emails: 360 },
      lead: undefined,
      items: [],
    });
    const back = todayPlan(busy, moves, { ...sorting, returning: false });
    expect(back.line).toEqual({ kind: "sorting", emails: 360 });
    expect(back.lead).toBeUndefined();
    expect(back.items).toHaveLength(5);
  });

  // Guards: one email in the mailbox breaking the plan.
  it("handles a single email", () => {
    const only = move("promotion", "trash", 1);
    const today = todayPlan({ ...base, scanned: 1 }, [only], { ...first, sorted: 1 });
    expect(today.line).toEqual({ kind: "first", emails: 1 });
    expect(today.lead).toMatchObject({ id: "promotion", move: { emails: 1 } });
    expect(today.items).toEqual([]);
  });
});
