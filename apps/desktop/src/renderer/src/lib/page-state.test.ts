import { t } from "@pochimail/ui/i18n/format.ts";
import { describe, expect, it, vi } from "vitest";
import { type Causes, interruptionOf } from "./page-state.ts";

const acts = { resume: vi.fn(), signIn: vi.fn(), retry: vi.fn() };
const calm: Causes = { offline: false };
const lost = { name: "me@work.example", provider: "graph" };
const failed = { words: "Something interrupted the check.", retryable: true };
const paused = { read: 2016, total: 4800 };
const of = (causes: Partial<Causes>) => interruptionOf({ ...calm, ...causes }, t, acts);

describe("interruptionOf", () => {
  // Guards: a banner that reports trouble where there is none.
  it("says nothing when nothing is in the way", () => {
    expect(of({})).toBeUndefined();
  });

  // Guards: a paused read hidden behind another trouble, with no way to go on from the page.
  it("says a paused read first, with its count, and offers Resume", () => {
    const state = of({ paused, offline: true, signedOut: lost, failed });
    expect(state).toMatchObject({ pose: "sleepy", title: "Paused at 2,016 of 4,800." });
    state?.action?.run();
    expect(acts.resume).toHaveBeenCalledOnce();
  });

  // Guards: a stale total said for a provider that never gave one (100k mailboxes).
  it("says only what was read when the total is unknown", () => {
    expect(of({ paused: { read: 41_200, total: null } })?.title).toBe(
      "Paused after 41,200 emails.",
    );
  });

  // Guards: an offline action that does nothing, or a sign-in asked for with no connection.
  it("says the connection is gone, with no action", () => {
    const state = of({ offline: true, signedOut: lost, failed });
    expect(state).toMatchObject({ pose: "offline", title: "You’re offline" });
    expect(state?.action).toBeUndefined();
  });

  // Guards: a provider id shown to the reader ("Reconnect graph"), or a signed-out account said as a failed check.
  it("names the signed-out account and its service, never the provider id", () => {
    const state = of({ signedOut: lost, failed });
    expect(state?.title).toBe("me@work.example signed out, so I can’t read it.");
    expect(state?.action?.label).toBe("Reconnect Outlook");
    expect(of({ signedOut: { ...lost, provider: "imap" } })?.action?.label).toBe("Reconnect");
  });

  // Guards: "Nothing needs you" said while the check fails.
  it("says the check failed, with why, and offers a retry only when one can help", () => {
    expect(of({ failed })).toMatchObject({
      title: "I couldn’t check your mail.",
      detail: "Something interrupted the check.",
      action: { label: "Try again" },
    });
    expect(of({ failed: { ...failed, retryable: false } })?.action).toBeUndefined();
  });
});
