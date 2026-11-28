import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { queryKeys } from "../../lib/query/keys.ts";
import {
  clearScanFailure,
  type ScanFailureReason,
  useScanFailure,
} from "../../lib/scan-failure.ts";
import { useScanStatus } from "../../lib/scan-status.tsx";
import { useWorkerClient } from "../../lib/worker-context.tsx";

/** How long "Done" stays before the dock goes back to idle. */
const DONE_MS = 6000;
/** Idle captions say "12 min ago": re-read the clock this often. */
const CLOCK_MS = 30_000;

export type ScanDockState =
  | { phase: "idle"; lastAt: number | null; sorted: number }
  | { phase: "running" | "paused"; processed: number; total: number | null; percent: number }
  | { phase: "done"; sorted: number }
  | { phase: "error"; reason: ScanFailureReason };

/**
 * The one state of the Scan dock, for every screen: idle, running, paused, done (a few seconds after a scan ends) or
 * error. It reads the shell's shared scan status and the last failure; nothing here is stored on disk.
 */
export function useScanDock(accountIds: readonly string[], account: string | undefined) {
  const client = useWorkerClient();
  const queryClient = useQueryClient();
  const scan = useScanStatus(accountIds);
  const failure = useScanFailure();
  const overview = useQuery({
    queryKey: queryKeys.overview(account),
    queryFn: () => client.call("overview.get", account === undefined ? {} : { accountId: account }),
  });
  const [now, setNow] = useState(() => Date.now());
  const lastAt = scan.lastRun?.at ?? null;
  const settling = lastAt !== null && now - lastAt < DONE_MS;
  useEffect(() => {
    const wait = settling && lastAt !== null ? lastAt + DONE_MS - Date.now() : CLOCK_MS;
    const timer = setTimeout(() => setNow(Date.now()), Math.max(wait, 0) + 20);
    return () => clearTimeout(timer);
  }, [settling, lastAt]);

  const start = useMutation({
    mutationFn: () => {
      clearScanFailure();
      return Promise.all(accountIds.map((accountId) => client.call("scan.start", { accountId })));
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["scan", "status"] }),
  });

  const sorted = scan.lastRun?.processed ?? overview.data?.scanned ?? 0;
  let state: ScanDockState;
  if (scan.active) {
    state = {
      phase: scan.paused ? "paused" : "running",
      processed: scan.processed,
      total: scan.total,
      percent: scan.percent,
    };
  } else if (failure !== undefined) state = { phase: "error", reason: failure };
  else if (settling) state = { phase: "done", sorted };
  else state = { phase: "idle", lastAt, sorted };

  return {
    state,
    now,
    start: () => start.mutate(),
    canStart: accountIds.length > 0 && !start.isPending && !scan.active,
    pause: scan.pause,
    resume: scan.resume,
    stop: scan.stop,
    dismiss: clearScanFailure,
  };
}
