import { t } from "@pochimail/ui/i18n/format.ts";
import { describe, expect, it } from "vitest";
import { alongsideOf, mastheadCopy, mastheadView, pochiOf } from "./masthead-view.ts";
import type { PlanItem, Today } from "./plan-view.ts";

const waiting: PlanItem = { kind: "attention", id: "waiting", count: 2, oldestDays: 3 };
const promotions: PlanItem = {
  kind: "cleanup",
  id: "promotion",
  move: {
    type: "promotion",
    act: "trash",
    senders: 2,
    unsubscribable: 0,
    emails: 40,
    sizeBytes: 9_000_000,
  },
};
const lead = (item: PlanItem): Today => ({ line: { kind: "lead", item }, lead: item, items: [] });
const quiet: Today = { line: { kind: "quiet" }, lead: undefined, items: [] };
const reading: Today = {
  line: { kind: "reading", read: 112, found: 1 },
  lead: undefined,
  items: [promotions],
};
const calm = { alongside: undefined, check: undefined };

describe("mastheadView", () => {
  // Guards: people waiting losing their lead sentence or the way to them.
  it("leads with the people waiting", () => {
    const copy = mastheadCopy(mastheadView(lead(waiting), calm), t);
    expect(copy.title).toBe("2 people are waiting on you");
    expect(copy.action).toMatchObject({ label: "See who", target: waiting });
  });

  // Guards: an awake Pochi or an action on a quiet day.
  it("lets Pochi sleep on a quiet day, with nothing to press", () => {
    const view = mastheadView(quiet, calm);
    expect(pochiOf(view)).toBe("sleepy");
    expect(mastheadCopy(view, t)).toMatchObject({
      title: "Nothing needs you today.",
      action: undefined,
    });
  });

  // Guards: Pochi idle while reading, or a lead button offered before the read ends.
  it("reads while the scan runs, with no action", () => {
    const view = mastheadView(reading, calm);
    expect(pochiOf(view)).toBe("thinking");
    expect(mastheadCopy(view, t).action).toBeUndefined();
  });

  // Guards: a first read that ends without Pochi's hop, or a hop on every later visit.
  it("hops once when the first read ends, and rests on later days", () => {
    const firstRead: Today = { line: { kind: "first", emails: 900 }, lead: promotions, items: [] };
    expect(pochiOf(mastheadView(firstRead, calm))).toBe("celebrate");
    expect(pochiOf(mastheadView(lead(promotions), calm))).toBe("idle");
  });

  // Guards: a later check that leaves the big Pochi idle, or ends without the hop.
  it("reads while a later check runs, then celebrates", () => {
    for (const today of [quiet, lead(promotions)]) {
      expect(pochiOf(mastheadView(today, { ...calm, check: "running" }))).toBe("thinking");
      expect(pochiOf(mastheadView(today, { ...calm, check: "done" }))).toBe("celebrate");
    }
    expect(pochiOf(mastheadView(reading, { ...calm, check: "done" }))).toBe("thinking");
  });

  // Guards: the biggest move losing its size line, or showing it beside the button.
  it("leads with the biggest move and its size under the sentence", () => {
    const copy = mastheadCopy(mastheadView(lead(promotions), calm), t);
    expect(copy.action).toMatchObject({ target: promotions });
    expect(copy.detail).toBe("9 MB");
  });
});

const ready = { kind: "ready", emails: 48210 } as const;
const reading3120 = { kind: "reading", read: 3120 } as const;
const first = { id: "a1", address: "me@example.com", state: ready, total: null };
const second = { id: "a2", address: "me@work.example", state: reading3120, total: 12904 };

describe("alongsideOf", () => {
  // Guards: a second account's first read hidden behind the first account's plan, or claimed where it does not apply.
  it("names the one account being read while another is ready, on All accounts only", () => {
    expect(alongsideOf(undefined, [first, second])).toEqual({
      accountId: "a2",
      address: "me@work.example",
      read: 3120,
      total: 12904,
    });
    expect(alongsideOf("a1", [first, second])).toBeUndefined();
    expect(alongsideOf(undefined, [second])).toBeUndefined();
  });

  // Guards: one account named while two are read, or a ready account claimed when none is.
  it("falls back when two accounts read, or when no other account is ready", () => {
    const third = { ...second, id: "a3", address: "shop@example.org" };
    expect(alongsideOf(undefined, [first, second, third])).toBeUndefined();
    const signedOut = { ...first, state: { kind: "signedOut" } as const };
    expect(alongsideOf(undefined, [signedOut, second])).toBeUndefined();
    const neverLoaded = { ...first, state: { kind: "unread" } as const };
    expect(alongsideOf(undefined, [neverLoaded, second])).toBeUndefined();
  });

  // Guards: an invented total said for a read whose total is not known yet.
  it("says only what was read when the total is unknown", () => {
    const alongside = alongsideOf(undefined, [first, { ...second, total: null }]);
    const view = mastheadView(quiet, { ...calm, alongside });
    expect(pochiOf(view)).toBe("thinking");
    expect(mastheadCopy(view, t).title).toBe("Reading me@work.example: 3,120 so far.");
  });

  // Guards: the account being read losing its sentence to today's line.
  it("comes before today's line", () => {
    const alongside = alongsideOf(undefined, [first, second]);
    const copy = mastheadCopy(mastheadView(lead(promotions), { ...calm, alongside }), t);
    expect(copy.title).toBe("Reading me@work.example: 3,120 of 12,904.");
    expect(copy.detail).toBe("Its moves join your plan when I finish.");
    expect(copy.action).toBeUndefined();
  });
});
