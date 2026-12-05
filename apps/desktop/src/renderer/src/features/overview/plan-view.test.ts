import { describe, expect, it } from "vitest";
import type { OverviewData } from "./overview-state.ts";
import { planItems, pochiState, todayPlan } from "./plan-view.ts";

const base: OverviewData = {
  scanned: 1000,
  toReview: 0,
  waiting: 0,
  deadlines: 0,
  important: 0,
  oldestWaitingDays: 0,
  cleanable: [],
  figures: {
    archived: 0,
    savedCount: 0,
    savedSize: 0,
    deletableSize: 0,
    unsubscribed: 0,
    totalSize: 0,
  },
};
const busy: OverviewData = {
  ...base,
  waiting: 3,
  oldestWaitingDays: 9,
  important: 2,
  cleanable: [
    { category: "newsletter", count: 654, size: 103_000_000 },
    { category: "notification", count: 96, size: 4_000_000 },
    { category: "promotion", count: 300, size: 50_000_000 },
  ],
};
const returning = { returning: true, scanning: false, classified: 1000 };

describe("planItems", () => {
  // Guards: a clean-up outranking a person waiting, or two lists that disagree on the order.
  it("ranks mail that needs you first, then clean-ups by what their action frees", () => {
    expect(planItems(busy).map((item) => item.id)).toEqual([
      "waiting",
      "important",
      "promotion",
      "notification",
      "newsletter",
    ]);
  });

  // Guards: a row for something that is not there, announcing a 0 as news.
  it("leaves out what has a count of zero", () => {
    expect(
      planItems({ ...base, cleanable: [{ category: "promotion", count: 0, size: 0 }] }),
    ).toEqual([]);
  });

  // Guards: a Review link that opens the wrong list.
  it("points each row at the section and filter that holds its emails", () => {
    const targets = Object.fromEntries(planItems(busy).map((item) => [item.id, item.review]));
    expect(targets.waiting).toEqual({ category: "personal", review: "waiting" });
    expect(targets.promotion).toEqual({ category: "promotion", review: "delete" });
    expect(targets.notification).toEqual({ category: "notification", review: "archive" });
    expect(targets.newsletter).toEqual({ category: "newsletter", review: "unsubscribe" });
  });

  // Guards: the oldest wait being lost, so Pochi cannot give the reason.
  it("carries the oldest wait on the waiting row", () => {
    expect(planItems(busy)[0]).toMatchObject({ id: "waiting", count: 3, oldestDays: 9 });
  });
});

describe("todayPlan", () => {
  // Guards: the first view offering several starts, or starting with a person's mail instead of an undoable clean-up.
  it("before Pochi has acted, makes the first clean-up the one Start here and keeps the rest after it", () => {
    const today = todayPlan(busy, { returning: false, scanning: false, classified: 1000 });
    expect(today.line).toEqual({ kind: "first", emails: 1000 });
    expect(today.start?.id).toBe("promotion");
    expect(today.items.map((item) => item.id)).toEqual([
      "waiting",
      "important",
      "notification",
      "newsletter",
    ]);
  });

  // Guards: a first view with nothing to start from, leaving an empty card.
  it("starts with the top row when only mail that needs you is found", () => {
    const today = todayPlan(
      { ...base, waiting: 2 },
      { returning: false, scanning: false, classified: 1000 },
    );
    expect(today.start?.id).toBe("waiting");
    expect(today.items).toEqual([]);
  });

  // Guards: Pochi leading with a clean-up while people wait, or speaking a count of rows instead of the lead row's own.
  it("after Pochi has acted, leads with the first row that needs you and its own count", () => {
    const today = todayPlan(busy, returning);
    expect(today.start).toBeUndefined();
    expect(today.line).toMatchObject({ kind: "attention", lead: { id: "waiting", count: 3 } });
    expect(today.items).toHaveLength(5);
  });

  // Guards: the clean-up sentence counting rows instead of emails.
  it("speaks the number of emails to clean up when nothing needs you", () => {
    const today = todayPlan({ ...busy, waiting: 0, important: 0 }, returning);
    expect(today.line).toEqual({ kind: "cleanup", emails: 1050 });
  });

  // Guards: "Nothing needs you" while the first scan is still reading, which is a guess.
  it("says it is still checking while a scan runs and has found nothing", () => {
    expect(todayPlan(base, { returning: true, scanning: true, classified: 1000 }).line).toEqual({
      kind: "checking",
    });
    expect(todayPlan(base, returning).line).toEqual({ kind: "quiet" });
  });

  // Guards: "Nothing needs you today" or "I read all N emails" while stored mail is still waiting for its type.
  it("never says quiet or first-time while classified mail is behind the stored mail", () => {
    const sorting = { returning: true, scanning: false, classified: 640 };
    expect(todayPlan(base, sorting)).toEqual({
      line: { kind: "sorting", emails: 360 },
      start: undefined,
      items: [],
    });
    expect(todayPlan(base, { ...sorting, scanning: true }).line).toEqual({
      kind: "sorting",
      emails: 360,
    });
    const first = todayPlan(busy, { ...sorting, returning: false });
    expect(first.line).toEqual({ kind: "sorting", emails: 360 });
    expect(first.start?.id).toBe("promotion");
    const back = todayPlan(busy, sorting);
    expect(back.line).toEqual({ kind: "sorting", emails: 360 });
    expect(back.items).toHaveLength(5);
  });

  // Guards: a quiet first day showing a Start here with nothing in it.
  it("is quiet, not first-time, when there is nothing to do", () => {
    const today = todayPlan(base, { returning: false, scanning: false, classified: 1000 });
    expect(today).toEqual({ line: { kind: "quiet" }, start: undefined, items: [] });
  });

  // Guards: one email in the mailbox breaking the plan.
  it("handles a single email", () => {
    const today = todayPlan(
      { ...base, scanned: 1, cleanable: [{ category: "promotion", count: 1, size: 0 }] },
      { returning: false, scanning: false, classified: 1 },
    );
    expect(today.line).toEqual({ kind: "first", emails: 1 });
    expect(today.start).toMatchObject({ id: "promotion", count: 1 });
  });
});

describe("pochiState", () => {
  // Guards: Pochi looking awake on a quiet day or idle while he reads.
  it("sleeps when quiet and reads while checking", () => {
    expect(pochiState({ kind: "quiet" })).toBe("sleepy");
    expect(pochiState({ kind: "checking" })).toBe("thinking");
    expect(pochiState({ kind: "sorting", emails: 5 })).toBe("thinking");
    expect(pochiState({ kind: "first", emails: 3 })).toBe("idle");
  });
});
