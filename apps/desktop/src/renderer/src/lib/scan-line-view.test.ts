import { describe, expect, it } from "vitest";
import type { ScanFailureReason } from "./scan-failure.ts";
import { scanLineView } from "./scan-line-view.ts";

type Input = Parameters<typeof scanLineView>[0];
type Scan = Input["scan"];

const NOW = 10 * 60_000;
const idle: Scan = { active: false, paused: false, processed: 0, total: null, lastRun: null };
const view = (input: Partial<Omit<Input, "scan">> & { scan?: Partial<Scan> } = {}) =>
  scanLineView({
    failure: undefined,
    checking: false,
    now: NOW,
    canStart: true,
    lost: undefined,
    ...input,
    scan: { ...idle, ...input.scan },
  });
const failure = (reason: ScanFailureReason, at = NOW - 1000) => ({
  reason,
  at,
  afterFirstRead: false,
});

describe("scanLineView", () => {
  // Guards: a running scan that offers anything but Pause, a paused one anything but Resume, or a count that is not the one read.
  it("offers Pause while a scan runs and Resume while it is paused, with the count read and the total once known", () => {
    expect(view({ scan: { active: true, processed: 2016 } })).toMatchObject({
      status: "scanning",
      words: { kind: "reading" },
      count: { processed: 2016, total: null },
      action: "pause",
    });
    expect(view({ scan: { active: true, processed: 2016, total: 4800 } }).count).toEqual({
      processed: 2016,
      total: 4800,
    });
    expect(view({ scan: { active: true, paused: true } })).toMatchObject({
      status: "paused",
      words: { kind: "paused" },
      action: "resume",
    });
  });

  // Guards: a scan still waiting behind a sync shown as reading 0, which looks stuck.
  it("says a queued scan is waiting, with no count", () => {
    expect(view({ scan: { active: true, queued: true } })).toMatchObject({
      words: { kind: "queued" },
      count: null,
      action: "pause",
    });
  });

  // Guards: a failure with no way forward, or an action that cannot help: Retry for a lost sign-in, a Reconnect with no account to reconnect.
  it("offers Retry after offline and other failures, and Reconnect only for a lost sign-in", () => {
    expect(view({ failure: failure("offline") })).toMatchObject({
      status: "offline",
      words: { kind: "offline" },
      action: "retry",
    });
    expect(view({ failure: failure("rate-limited") })).toMatchObject({
      status: "error",
      action: "retry",
    });
    expect(view({ failure: failure("auth-expired"), lost: "auth-expired" }).action).toBe(
      "reconnect",
    );
    expect(view({ failure: failure("auth-expired"), lost: undefined }).action).toBeNull();
    expect(view({ failure: failure("auth-expired"), lost: "mail-access" }).words).toEqual({
      kind: "failed",
      reason: "mail-access",
    });
  });

  // Guards: a Check now or Retry that shows nothing until the worker answers.
  it("says it is checking while a check is starting, over an earlier failure", () => {
    expect(view({ checking: true, failure: failure("offline") })).toMatchObject({
      status: "scanning",
      words: { kind: "checking" },
      action: null,
    });
  });

  // Guards: a rate limit with no word of when the mail can be read again, or a time already past.
  it("says when a rate limit ends, until it has ended", () => {
    const limited = { ...failure("rate-limited"), resumeAt: NOW + 60_000 };
    expect(view({ failure: limited }).words).toEqual({ kind: "waiting", until: NOW + 60_000 });
    expect(view({ failure: { ...limited, resumeAt: NOW - 1 } }).words).toEqual({
      kind: "failed",
      reason: "rate-limited",
    });
  });

  // Guards: an old failure shown again after a later scan ended, or a live scan hidden behind a failure.
  it("shows a failure only until a later scan has ended, and never over a live scan", () => {
    const later = { at: NOW - 500, processed: 5 };
    expect(view({ failure: failure("unknown"), scan: { lastRun: later } }).status).toBe("done");
    expect(view({ failure: failure("unknown"), scan: { active: true } }).status).toBe("scanning");
  });

  // Guards: "Done" for a scan whose count is unknown, a done line that outlasts its minute, or a line with no action when nothing runs.
  it("says done for a minute and offers Check again, then says when it last checked and offers Check now", () => {
    const ended = (processed: number | null, ago: number) => ({
      scan: { lastRun: { at: NOW - ago, processed } },
    });
    expect(view(ended(40, 1000))).toMatchObject({
      status: "done",
      words: { kind: "checked", at: NOW - 1000 },
      count: null,
      action: "rescan",
    });
    expect(view(ended(40, 61_000))).toMatchObject({
      status: "idle",
      words: { kind: "checked", at: NOW - 61_000 },
      action: "scan",
    });
    expect(view(ended(null, 1000)).status).toBe("idle");
    expect(view()).toMatchObject({ status: "idle", words: { kind: "never" }, action: "scan" });
    expect(view({ canStart: false }).action).toBeNull();
    expect(view({ ...ended(40, 1000), canStart: false }).action).toBeNull();
  });
});
