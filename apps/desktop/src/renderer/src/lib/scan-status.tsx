import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createContext, type ReactNode, useContext, useEffect, useMemo, useState } from "react";
import { finishedScan, latestRun, type SeenProgress } from "./finished-scan.ts";
import { readLastScan, writeLastScan } from "./last-scan-store.ts";
import { queryKeys } from "./query/keys.ts";
import type { LastRun, ScanJob } from "./scan-status-types.ts";
import { useWorkerClient } from "./worker-context.tsx";

/** At most one figure refresh per interval while events stream in; between refreshes the old figures stay on screen. */
const REFRESH_EVERY_MS = 1000;

type ScanState = {
  readonly jobs: readonly ScanJob[];
  /** The newest scan that finished: seen ending in this session, else the newer of the record in `last-scan-store` (localStorage) and the worker's `digest.get` `generatedAt`. */
  readonly lastRun: LastRun | null;
  readonly progress: Readonly<Record<string, SeenProgress>>;
};

const ScanStateContext = createContext<ScanState | undefined>(undefined);

type ScanAction = () => Promise<void>;

export type ScanStatus = {
  /** Whether the worker has a running or paused scan for these accounts. */
  readonly active: boolean;
  /** Read from the worker's jobs, so it survives leaving the screen and reloads. */
  readonly paused: boolean;
  /** 0 to 100; 0 while no total is known. */
  readonly percent: number;
  readonly processed: number;
  /** `null` while any account cannot say how many emails it has. */
  readonly total: number | null;
  /** The newest scan that finished: seen ending in this session, else the newer of the record in `last-scan-store` (localStorage) and the worker's `digest.get` `generatedAt`. */
  readonly lastRun: LastRun | null;
  pause: ScanAction;
  resume: ScanAction;
};

/**
 * One owner of the worker's live scan state for the whole shell. It reads `scan.status`, listens to `scan.progress`
 * once per account, and derives every screen's status from that shared state.
 */
export function ScanStatusProvider({ children }: { children: ReactNode }) {
  const client = useWorkerClient();
  const queryClient = useQueryClient();
  const [progress, setProgress] = useState<Record<string, SeenProgress>>({});
  const accounts = useQuery({
    queryKey: queryKeys.accounts(),
    queryFn: () => client.call("accounts.list"),
  });
  const accountIds = accounts.data?.map((a) => a.id) ?? [];
  const key = accountIds.join("\u0000");
  const jobs = useQuery({
    queryKey: queryKeys.scanStatus(accountIds),
    queryFn: () => client.call("scan.status", { accountIds: [...accountIds] }),
    enabled: accountIds.length > 0,
  });

  // A new scan of an account that finished earlier counts from its own events, not from the old `done`.
  const live = [...new Set(jobs.data?.map((job) => job.accountId))];
  const [liveBefore, setLiveBefore] = useState<readonly string[]>([]);
  if (live.join("\u0000") !== liveBefore.join("\u0000")) {
    setLiveBefore(live);
    const stale = live.filter(
      (id) => !liveBefore.includes(id) && progress[id]?.event.phase === "done",
    );
    if (stale.length > 0) {
      setProgress((all) =>
        Object.fromEntries(Object.entries(all).filter(([id]) => !stale.includes(id))),
      );
    }
  }

  // biome-ignore lint/correctness/useExhaustiveDependencies: `key` is the stable identity of `accountIds`.
  useEffect(() => {
    let last = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const refresh = () => {
      if (timer !== undefined) clearTimeout(timer);
      last = Date.now();
      timer = undefined;
      void queryClient.invalidateQueries({ queryKey: ["overview"] });
      void queryClient.invalidateQueries({ queryKey: ["scan", "status"] });
    };
    const stops = accountIds.map((accountId) =>
      client.subscribe(
        "scan.progress",
        { accountId },
        (event) => {
          // A finished account keeps its last event: the count it reached stays in the sum.
          const seen = { event, at: Date.now() };
          setProgress((all) => ({ ...all, [accountId]: seen }));
          if (event.phase === "done") {
            refresh();
            return;
          }
          const wait = REFRESH_EVERY_MS - (Date.now() - last);
          if (wait <= 0) refresh();
          else timer ??= setTimeout(refresh, wait);
        },
        () => {},
      ),
    );
    return () => {
      if (timer !== undefined) clearTimeout(timer);
      for (const stop of stops) stop();
    };
  }, [client, queryClient, key]);

  // The worker's newest digest says when a scan ended even if this screen opened afterwards.
  const digest = useQuery({
    queryKey: queryKeys.digest(),
    queryFn: () => client.call("digest.get", {}),
  });
  const [stored] = useState(readLastScan);
  const finished = live.length === 0 ? finishedScan(progress, accountIds) : null;
  const finishedAt = finished?.at;
  const finishedProcessed = finished?.processed;
  useEffect(() => {
    if (finishedAt !== undefined && finishedProcessed !== undefined) {
      writeLastScan({ at: finishedAt, processed: finishedProcessed });
    }
  }, [finishedAt, finishedProcessed]);

  const value = useMemo<ScanState>(
    () => ({
      jobs: jobs.data ?? [],
      lastRun: latestRun(finished, stored, digest.data?.generatedAt),
      progress,
    }),
    [jobs.data, finished, stored, digest.data?.generatedAt, progress],
  );
  return <ScanStateContext.Provider value={value}>{children}</ScanStateContext.Provider>;
}

/** Each account's last scan event seen in this session, finished ones included. */
export function useSeenProgress(): Readonly<Record<string, SeenProgress>> {
  const state = useContext(ScanStateContext);
  if (state === undefined) throw new Error("useSeenProgress requires ScanStatusProvider");
  return state.progress;
}

/** The accounts with a running or paused scan, whichever accounts are selected. */
export function useLiveScanAccountIds(): readonly string[] {
  const state = useContext(ScanStateContext);
  if (state === undefined) throw new Error("useLiveScanAccountIds requires ScanStatusProvider");
  return [...new Set(state.jobs.map((job) => job.accountId))];
}

/**
 * The live scan state of the given accounts, derived from the shell's single subscription set. Pause and resume
 * still act through the worker, on the live jobs of these accounts only.
 */
export function useScanStatus(accountIds: readonly string[]): ScanStatus {
  const state = useContext(ScanStateContext);
  const client = useWorkerClient();
  const queryClient = useQueryClient();
  if (state === undefined) throw new Error("useScanStatus requires ScanStatusProvider");

  const live = state.jobs.filter((job) => accountIds.includes(job.accountId));
  // Every account of this scan: still live, or finished in this session. A finished account leaves the worker's live
  // jobs but its count stays in the sum, so the number only ever goes up while the others carry on.
  const events = Object.values(state.progress)
    .map(({ event }) => event)
    .filter(
      (event) =>
        accountIds.includes(event.accountId) &&
        (event.phase === "done" || live.some((job) => job.accountId === event.accountId)),
    );
  const counted = [
    ...events.map((event) => ({ id: event.accountId, processed: event.processed })),
    ...live
      .filter((job) => !events.some((event) => event.accountId === job.accountId))
      .map((job) => ({ id: job.accountId, processed: job.processed })),
  ];
  const processed = counted.reduce((sum, account) => sum + account.processed, 0);
  const known = events.length === counted.length && events.every((event) => event.total !== null);
  const total =
    known && counted.length > 0 ? events.reduce((sum, event) => sum + (event.total ?? 0), 0) : null;
  const percent = total === null || total === 0 ? 0 : Math.min(100, (processed / total) * 100);

  const act = (status: "running" | "paused", call: "scan.pause" | "scan.resume") =>
    Promise.all(
      live
        .filter((job) => job.status === status)
        .map((job) => client.call(call, { jobId: job.jobId })),
    )
      .then(() => undefined)
      .finally(() => void queryClient.invalidateQueries({ queryKey: ["scan", "status"] }));

  return {
    lastRun: state.lastRun,
    active: live.length > 0,
    paused: live.some((job) => job.status === "paused"),
    percent,
    processed,
    total,
    pause: () => act("running", "scan.pause"),
    resume: () => act("paused", "scan.resume"),
  };
}
