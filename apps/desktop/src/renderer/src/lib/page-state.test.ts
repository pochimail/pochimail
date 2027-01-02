import { t } from "@pochimail/ui/i18n/format.ts";
import { describe, expect, it, vi } from "vitest";
import {
  blocksAll,
  type Causes,
  interruptionOf,
  type PageState,
  withInterruption,
} from "./page-state.ts";

const acts = { resume: vi.fn(), signIn: vi.fn(), retry: vi.fn() };
const lost = { name: "me@work.example", provider: "graph" };
const paused = { read: 2016, total: 4800 };
const words = "Something interrupted the check.";
const offline = { view: { status: "offline", action: "retry" }, words } as const;
const failed = { view: { status: "error", action: "retry" }, words } as const;
const of = (causes: Causes) => interruptionOf(causes, t, acts);

describe("interruptionOf", () => {
  // Guards: a banner that reports trouble where there is none.
  it("says nothing when nothing is in the way", () => {
    expect(of({})).toBeUndefined();
  });

  // Guards: a lesser trouble hiding a greater one.
  it("says paused first, then offline, then signed out, then the failed check", () => {
    const said = [
      of({ paused, stopped: offline, signedOut: lost }),
      of({ stopped: offline, signedOut: lost }),
      of({ stopped: failed, signedOut: lost }),
      of({ stopped: failed }),
    ].map((state) => state?.title);
    expect(said).toEqual([
      "Paused at 2,016 of 4,800.",
      "You’re offline",
      "me@work.example signed out, so I can’t read it.",
      "I couldn’t check your mail.",
    ]);
  });

  // Guards: a paused read with no way to go on, or a stale total for a provider that gave none.
  it("offers Resume, and says only what was read when the total is unknown", () => {
    of({ paused })?.action?.run();
    expect(acts.resume).toHaveBeenCalledOnce();
    expect(of({ paused: { read: 41_200, total: null } })?.title).toBe(
      "Paused after 41,200 emails.",
    );
    expect(of({ stopped: offline })?.action).toBeUndefined();
  });

  // Guards: a provider id shown to the reader ("Reconnect graph").
  it("names the signed-out account's service, never the provider id", () => {
    expect(of({ signedOut: lost })?.action?.label).toBe("Reconnect Outlook");
    expect(of({ signedOut: { ...lost, provider: "imap" } })?.action?.label).toBe("Reconnect");
  });

  // Guards: a wait for the provider announced as a failed check.
  it("says only the wait during a rate limit", () => {
    const view = { status: "paused", action: null } as const;
    expect(of({ stopped: { view, words: "I’m slowing down." } })).toEqual({
      pose: "sleepy",
      title: "I’m slowing down.",
    });
  });

  // Guards: "Nothing needs you today" said while the check fails.
  it("says the check failed, with why, and offers a retry only when one can help", () => {
    expect(of({ stopped: failed })).toMatchObject({
      detail: words,
      action: { label: "Try again" },
    });
    const waiting = { view: { status: "error", action: null }, words } as const;
    expect(of({ stopped: waiting })?.action).toBeUndefined();
  });
});

describe("withInterruption", () => {
  const own: PageState = {
    pose: "idle",
    title: "16 documents not saved",
    action: { label: "Save", run: vi.fn() },
  };
  const state = of({ signedOut: lost }) as PageState;

  // Guards: one signed-out account taking the action away from the healthy ones.
  it("keeps the page's sentence and action while only some accounts are in the way", () => {
    const said = withInterruption(own, { state, blocks: false });
    expect(said).toMatchObject({ title: own.title, action: own.action });
    expect(said?.aside).toMatchObject({
      text: "me@work.example signed out, so I can’t read it.",
      action: { label: "Reconnect Outlook" },
    });
  });

  // Guards: an action offered when no account can do it, or trouble left unsaid.
  it("says the trouble instead when every account is in the way, or the page says nothing", () => {
    expect(withInterruption(undefined, { state, blocks: false })).toBe(state);
    expect(withInterruption({ pose: "idle", title: "x" }, { state, blocks: true })).toBe(state);
    expect(blocksAll(["a1", "a2"], ["a2"])).toBe(false);
    expect(blocksAll(["a1", "a2"], ["a2", "a1"])).toBe(true);
    expect(blocksAll([], [])).toBe(false);
  });
});
