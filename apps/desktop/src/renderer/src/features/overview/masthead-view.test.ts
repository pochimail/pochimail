import { t } from "@pochimail/ui/i18n/format.ts";
import { describe, expect, it } from "vitest";
import { type MastheadContext, mastheadCopy, mastheadView, pochiOf } from "./masthead-view.ts";
import type { PlanItem, Today } from "./plan-view.ts";

const waiting: PlanItem = { kind: "attention", id: "waiting", count: 2, oldestDays: 3 };
const promotions: PlanItem = { kind: "cleanup", id: "promotion", count: 40, size: 9_000_000 };
const lead = (item: PlanItem): Today => ({ line: { kind: "lead", item }, lead: item, items: [] });
const quiet: Today = { line: { kind: "quiet" }, lead: undefined, items: [] };
const reading: Today = {
  line: { kind: "reading", read: 112, found: 1 },
  lead: undefined,
  items: [promotions],
};
const calm: MastheadContext = { paused: undefined, offline: false, signedOut: undefined };
const lost = { accountId: "a2", name: "me@work.example" };

describe("mastheadView", () => {
  // Guards: a paused read hidden behind today's line, with no way to go on from the page.
  it("says a paused read first, with its count, and offers Go on", () => {
    const view = mastheadView(lead(waiting), { ...calm, paused: { read: 2016, total: 4800 } });
    expect(view).toEqual({ kind: "paused", read: 2016, total: 4800 });
    expect(pochiOf(view)).toBe("sleepy");
    const copy = mastheadCopy(view, t);
    expect(copy.title).toBe("Paused at 2,016 of 4,800.");
    expect(copy.action).toEqual({ kind: "resume", label: "Go on" });
  });

  // Guards: a stale total said for a provider that never gave one (100k mailboxes).
  it("says only what was read when the total is unknown", () => {
    const view = mastheadView(quiet, { ...calm, paused: { read: 41_200, total: null } });
    expect(mastheadCopy(view, t).title).toBe("Paused after 41,200 emails.");
  });

  // Guards: "Nothing needs you" said while no check can run, or an offline action that does nothing.
  it("says the connection is gone, with no action of its own", () => {
    const view = mastheadView(quiet, { ...calm, offline: true });
    expect(view).toEqual({ kind: "offline" });
    expect(pochiOf(view)).toBe("offline");
    expect(mastheadCopy(view, t).action).toBeUndefined();
  });

  // Guards: a signed-out account hidden behind the biggest move, or Sign in again for the wrong account.
  it("puts a signed-out account before the biggest move, and signs that account in", () => {
    const view = mastheadView(lead(promotions), { ...calm, signedOut: lost });
    expect(pochiOf(view)).toBe("signedOut");
    const copy = mastheadCopy(view, t);
    expect(copy.title).toBe("me@work.example signed out, so I can’t read it.");
    expect(copy.action).toEqual({ kind: "signIn", label: "Sign in again", accountId: "a2" });
  });

  // Guards: people waiting pushed down by a broken account (people first, then the account).
  it("keeps people waiting first even when an account signed out", () => {
    const view = mastheadView(lead(waiting), { ...calm, signedOut: lost });
    expect(view.kind).toBe("today");
    const copy = mastheadCopy(view, t);
    expect(copy.title).toBe("2 people are waiting on you");
    expect(copy.action).toMatchObject({ kind: "open", label: "See who", target: waiting });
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

  // Guards: the biggest move losing its size note when it leads.
  it("leads with the biggest move and its size", () => {
    const copy = mastheadCopy(mastheadView(lead(promotions), calm), t);
    expect(copy.action).toMatchObject({ kind: "open", target: promotions });
    expect(copy.note).toBe("Sales and marketing · 9 MB");
  });
});
