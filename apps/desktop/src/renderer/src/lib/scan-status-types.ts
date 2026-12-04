import type { EventOf, OutputOf } from "#shared/ipc/contract.ts";

/** One live worker scan job, as returned by `scan.status`. */
export type ScanJob = OutputOf<"scan.status">[number];

/** One per-account progress event, as pushed by `scan.progress`. */
export type ScanProgressEvent = EventOf<"scan.progress">;

/** When the newest scan ended; `processed` is unknown when only the worker's digest says so. */
export type LastRun = { readonly at: number; readonly processed: number | null };
