import type { EventOf, OutputOf } from "#shared/ipc/contract.ts";

export type ScanJob = OutputOf<"scan.status">[number];

export type ScanProgressEvent = EventOf<"scan.progress">;

export type LastRun = { readonly at: number; readonly processed: number | null };
