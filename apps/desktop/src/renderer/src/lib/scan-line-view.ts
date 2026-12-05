import type { ScanFailure, ScanFailureReason } from "./scan-failure.ts";
import type { LastRun } from "./scan-status-types.ts";

/** A scan that ended less than a minute ago still reads as done; after that it is the plain "checked" line. It offers Check again, the plain line Check now. */
const DONE_WINDOW_MS = 60_000;

type ScanLineStatus = "idle" | "scanning" | "paused" | "done" | "offline" | "error";
export type ScanLineAction = "scan" | "rescan" | "pause" | "resume" | "retry" | "reconnect";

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
  /** While a scan runs or is paused: the emails read so far and, once every account knows it, the total. */
  count: { processed: number; total: number | null } | null;
  /** The one thing the person can do now; `null` when nothing helps. */
  action: ScanLineAction | null;
};

type ScanLineInput = {
  scan: {
    active: boolean;
    paused: boolean;
    processed: number;
    total: number | null;
    lastRun: LastRun | null;
  };
  failure: ScanFailure | undefined;
  now: number;
  canStart: boolean;
  /** An account lost access, so signing in again is possible from here. */
  canReconnect: boolean;
};

const liveView = ({ paused, processed, total }: ScanLineInput["scan"]): ScanLineView =>
  paused
    ? { status: "paused", words: { kind: "paused" }, count: { processed, total }, action: "resume" }
    : {
        status: "scanning",
        words: { kind: "reading" },
        count: { processed, total },
        action: "pause",
      };

const failureView = (reason: ScanFailureReason, canReconnect: boolean): ScanLineView => {
  if (reason === "offline")
    return { status: "offline", words: { kind: "offline" }, count: null, action: "retry" };
  const reconnect = canReconnect ? "reconnect" : null;
  return {
    status: "error",
    words: { kind: "failed", reason },
    count: null,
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
  const check = canStart ? "scan" : null;
  if (lastRun === null)
    return { status: "idle", words: { kind: "never" }, count: null, action: check };
  return lastRun.processed !== null && now - lastRun.at < DONE_WINDOW_MS
    ? {
        status: "done",
        words: { kind: "done", count: lastRun.processed },
        count: null,
        action: canStart ? "rescan" : null,
      }
    : { status: "idle", words: { kind: "checked", at: lastRun.at }, count: null, action: check };
}
