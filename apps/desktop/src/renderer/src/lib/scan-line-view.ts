import { failureAction } from "./failure-words.ts";
import type { ScanFailure, ScanFailureReason, SignInLoss } from "./scan-failure.ts";
import type { LastRun } from "./scan-status-types.ts";

const DONE_WINDOW_MS = 60_000;

type ScanLineStatus = "idle" | "scanning" | "paused" | "done" | "offline" | "error";
export type ScanLineAction = "scan" | "rescan" | "pause" | "resume" | "retry" | "reconnect";

export type ScanLineWords =
  | { kind: "never" }
  | { kind: "checked"; at: number }
  | { kind: "checking" }
  | { kind: "reading" }
  | { kind: "queued" }
  | { kind: "paused" }
  | { kind: "offline" }
  | { kind: "waiting"; until: number }
  | { kind: "failed"; reason: Exclude<ScanFailureReason, "offline" | "rate-limited"> };

export type ScanLineView = {
  status: ScanLineStatus;
  words: ScanLineWords;
  count: { processed: number; total: number | null } | null;
  action: ScanLineAction | null;
};

type ScanLineInput = {
  scan: {
    active: boolean;
    paused: boolean;
    queued?: boolean;
    processed: number;
    total: number | null;
    lastRun: LastRun | null;
  };
  failure: ScanFailure | undefined;
  checking: boolean;
  now: number;
  canStart: boolean;
  lost: SignInLoss | undefined;
};

export const justChecked = (lastRun: LastRun | null, now: number): boolean =>
  lastRun !== null && lastRun.processed !== null && now - lastRun.at < DONE_WINDOW_MS;

const liveView = ({ paused, queued, processed, total }: ScanLineInput["scan"]): ScanLineView => {
  if (paused)
    return {
      status: "paused",
      words: { kind: "paused" },
      count: { processed, total },
      action: "resume",
    };
  return {
    status: "scanning",
    words: { kind: queued ? "queued" : "reading" },
    count: queued ? null : { processed, total },
    action: "pause",
  };
};

const failureView = (
  { reason, at, resumeAt }: ScanFailure,
  lost: SignInLoss | undefined,
): ScanLineView => {
  // A wait, not a fault: the read starts again by itself.
  if (reason === "rate-limited")
    return {
      status: "paused",
      words: { kind: "waiting", until: resumeAt ?? at },
      count: null,
      action: null,
    };
  if (reason === "offline")
    return { status: "offline", words: { kind: "offline" }, count: null, action: "retry" };
  const shown = reason === "auth-expired" ? (lost ?? reason) : reason;
  return {
    status: "error",
    words: { kind: "failed", reason: shown },
    count: null,
    action: failureAction(shown, lost),
  };
};

export function scanLineView({
  scan,
  failure,
  checking,
  now,
  canStart,
  lost,
}: ScanLineInput): ScanLineView {
  if (scan.active) return liveView(scan);
  if (checking)
    return { status: "scanning", words: { kind: "checking" }, count: null, action: null };
  const { lastRun } = scan;
  if (failure !== undefined && (lastRun === null || lastRun.at < failure.at))
    return failureView(failure, lost);
  const check = canStart ? "scan" : null;
  if (lastRun === null)
    return { status: "idle", words: { kind: "never" }, count: null, action: check };
  return justChecked(lastRun, now)
    ? {
        status: "done",
        words: { kind: "checked", at: lastRun.at },
        count: null,
        action: canStart ? "rescan" : null,
      }
    : { status: "idle", words: { kind: "checked", at: lastRun.at }, count: null, action: check };
}
