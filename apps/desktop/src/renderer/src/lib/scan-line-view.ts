import type { ScanFailure, ScanFailureReason } from "./scan-failure.ts";
import type { LastRun } from "./scan-status-types.ts";

/** A scan that ended less than a minute ago still reads as done; after that it is the plain "checked" line. */
const DONE_WINDOW_MS = 60_000;

type ScanLineStatus = "idle" | "scanning" | "paused" | "done" | "offline" | "error";
export type ScanLineAction = "scan" | "pause" | "resume" | "retry" | "reconnect";

export type ScanLineWords =
  | { kind: "never" }
  | { kind: "checked"; at: number }
  | { kind: "done"; count: number }
  | { kind: "reading" }
  | { kind: "paused" }
  | { kind: "offline" }
  | { kind: "failed"; reason: Exclude<ScanFailureReason, "offline"> };

export type ScanLineView = {
  status: ScanLineStatus;
  words: ScanLineWords;
  /** 0 to 100 while a scan runs and its total is known. */
  percent: number | null;
  /** The one thing the person can do now; `null` when nothing helps. */
  action: ScanLineAction | null;
};

type ScanLineInput = {
  scan: {
    active: boolean;
    paused: boolean;
    total: number | null;
    percent: number;
    lastRun: LastRun | null;
  };
  failure: ScanFailure | undefined;
  now: number;
  canStart: boolean;
  /** An account lost access, so signing in again is possible from here. */
  canReconnect: boolean;
};

const liveView = (scan: ScanLineInput["scan"]): ScanLineView =>
  scan.paused
    ? { status: "paused", words: { kind: "paused" }, percent: null, action: "resume" }
    : {
        status: "scanning",
        words: { kind: "reading" },
        percent: scan.total === null ? null : scan.percent,
        action: "pause",
      };

const failureView = (reason: ScanFailureReason, canReconnect: boolean): ScanLineView => {
  if (reason === "offline")
    return { status: "offline", words: { kind: "offline" }, percent: null, action: "retry" };
  const reconnect = canReconnect ? "reconnect" : null;
  return {
    status: "error",
    words: { kind: "failed", reason },
    percent: null,
    action: reason === "auth-expired" ? reconnect : "retry",
  };
};

/** What the sidebar's status line says and offers: a live scan first, then a failure the last scan has not outlived, then the last scan. */
export function scanLineView({
  scan,
  failure,
  now,
  canStart,
  canReconnect,
}: ScanLineInput): ScanLineView {
  if (scan.active) return liveView(scan);
  const { lastRun } = scan;
  if (failure !== undefined && (lastRun === null || lastRun.at < failure.at))
    return failureView(failure.reason, canReconnect);
  const action = canStart ? "scan" : null;
  if (lastRun === null) {
    return { status: "idle", words: { kind: "never" }, percent: null, action };
  }
  return lastRun.processed !== null && now - lastRun.at < DONE_WINDOW_MS
    ? {
        status: "done",
        words: { kind: "done", count: lastRun.processed },
        percent: null,
        action: null,
      }
    : { status: "idle", words: { kind: "checked", at: lastRun.at }, percent: null, action };
}
