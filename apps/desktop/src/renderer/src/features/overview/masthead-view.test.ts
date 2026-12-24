import { t } from "@pochimail/ui/i18n/format.ts";
import { describe, expect, it } from "vitest";
import {
  alongsideOf,
  type MastheadContext,
  mastheadCopy,
  mastheadView,
  pochiOf,
} from "./masthead-view.ts";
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
const calm: MastheadContext = {
  paused: undefined,
  offline: false,
  failed: undefined,
  signedOut: undefined,
  alongside: undefined,
  check: undefined,
};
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

  // Guards: "Nothing needs you" said while the check fails.
  it("says the check failed, with why, and offers a retry", () => {
    const view = mastheadView(quiet, {
      ...calm,
      failed: { words: "Something interrupted the scan.", retryable: true },
    });
    expect(mastheadCopy(view, t)).toMatchObject({
      title: "I couldn’t check your mail.",
      detail: "Something interrupted the scan.",
      action: { kind: "retry", label: "Try again" },
    });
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
    expect(copy.action).toMatchObject({ kind: "open", target: promotions });
    expect(copy.detail).toBe("Sales and marketing · 9 MB");
    expect(copy.note).toBeUndefined();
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

  // Guards: a signed-out account or a paused read hidden behind the account being read.
  it("comes after paused, offline and signed out, and before today's line", () => {
    const alongside = alongsideOf(undefined, [first, second]);
    expect(mastheadView(lead(promotions), { ...calm, alongside, signedOut: lost }).kind).toBe(
      "signedOut",
    );
    expect(mastheadView(lead(promotions), { ...calm, alongside, offline: true }).kind).toBe(
      "offline",
    );
    const view = mastheadView(lead(promotions), { ...calm, alongside });
    const copy = mastheadCopy(view, t);
    expect(copy.title).toBe("Reading me@work.example: 3,120 of 12,904.");
    expect(copy.detail).toBe(
      "Its moves join your plan when I finish reading it. Nothing changes on it until you say so.",
    );
    expect(copy.action).toBeUndefined();
  });
});
