import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createContext, type ReactNode, useContext, useEffect, useMemo, useState } from "react";
import { logFailure } from "#renderer/lib/log-failure.ts";
import { finishedScan, latestRun, type SeenProgress } from "./finished-scan.ts";
import { readLastScan, writeLastScan } from "./last-scan-store.ts";
import { accountsQuery } from "./query/account-queries.ts";
import { queryKeys, queryRoots } from "./query/keys.ts";
import type { LastRun, ScanJob } from "./scan-status-types.ts";
import { scanTotals } from "./scan-totals.ts";
import { throttled } from "./throttled.ts";
import { useWorkerClient } from "./worker-context.tsx";

const OVERVIEW_EVERY_MS = 1000;
const CATEGORIES_EVERY_MS = 2000;
const LIVE_JOBS_EVERY_MS = 2000;

type ScanState = {
  readonly jobs: readonly ScanJob[];
  readonly known: boolean;
  readonly lastRun: LastRun | null;
  readonly progress: Readonly<Record<string, SeenProgress>>;
};

const ScanStateContext = createContext<ScanState | undefined>(undefined);

type ScanAction = () => Promise<void>;

export type ScanStatus = {
  readonly known: boolean;
  readonly active: boolean;
  readonly paused: boolean;
  readonly queued: boolean;
  readonly percent: number;
  readonly processed: number;
  readonly total: number | null;
  readonly lastRun: LastRun | null;
  pause: ScanAction;
  resume: ScanAction;
};

export function ScanStatusProvider({ children }: { children: ReactNode }) {
  const client = useWorkerClient();
  const queryClient = useQueryClient();
  const [progress, setProgress] = useState<Record<string, SeenProgress>>({});
  const accounts = useQuery(accountsQuery(client));
  const accountIds = accounts.data?.map((a) => a.id) ?? [];
  const key = accountIds.join("\u0000");
  const jobs = useQuery({
    queryKey: queryKeys.scanStatus(accountIds),
    queryFn: () => client.call("scan.status", { accountIds: [...accountIds] }),
    enabled: accountIds.length > 0,
    refetchInterval: (query) => (query.state.data?.length ? LIVE_JOBS_EVERY_MS : false),
  });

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
    const overview = throttled(() => {
      // The question is slow to work out, so it waits for an account to finish.
      void queryClient.invalidateQueries({
        queryKey: queryRoots.overview,
        predicate: ({ queryKey }) => queryKey[1] !== queryRoots.overviewAsk[1],
      });
      void queryClient.invalidateQueries({ queryKey: queryRoots.scanStatus });
    }, OVERVIEW_EVERY_MS);
    const categories = throttled(() => {
      void queryClient.invalidateQueries({ queryKey: queryRoots.mailbox });
      void queryClient.invalidateQueries({ queryKey: queryRoots.review });
    }, CATEGORIES_EVERY_MS);
    const stops = accountIds.map((accountId) =>
      client.subscribe(
        "scan.progress",
        { accountId },
        (event) => {
          const seen = { event, at: Date.now() };
          setProgress((all) => ({ ...all, [accountId]: seen }));
          categories.request();
          if (event.phase === "done") {
            overview.now();
            void queryClient.invalidateQueries({ queryKey: queryRoots.overviewAsk });
          } else overview.request();
        },
        (error) => logFailure("scan.progress", error),
      ),
    );
    return () => {
      overview.cancel();
      categories.cancel();
      for (const stop of stops) stop();
    };
  }, [client, queryClient, key]);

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
      known: jobs.data !== undefined,
      lastRun: latestRun(finished, stored, digest.data?.generatedAt),
      progress,
    }),
    [jobs.data, finished, stored, digest.data?.generatedAt, progress],
  );
  return <ScanStateContext.Provider value={value}>{children}</ScanStateContext.Provider>;
}

export function useSeenProgress(): Readonly<Record<string, SeenProgress>> {
  const state = useContext(ScanStateContext);
  if (state === undefined) throw new Error("useSeenProgress requires ScanStatusProvider");
  return state.progress;
}

export function useLiveScanJobs(): readonly ScanJob[] {
  const state = useContext(ScanStateContext);
  if (state === undefined) throw new Error("useLiveScanJobs requires ScanStatusProvider");
  return state.jobs;
}

export function useLiveScanAccountIds(): readonly string[] {
  return [...new Set(useLiveScanJobs().map((job) => job.accountId))];
}

export function useScanStatus(accountIds: readonly string[]): ScanStatus {
  const state = useContext(ScanStateContext);
  const client = useWorkerClient();
  const queryClient = useQueryClient();
  if (state === undefined) throw new Error("useScanStatus requires ScanStatusProvider");

  const { live, processed, total, percent } = scanTotals(state.jobs, state.progress, accountIds);

  const act = (status: "running" | "paused", call: "scan.pause" | "scan.resume") =>
    Promise.all(
      live
        .filter((job) => job.status === status)
        .map((job) => client.call(call, { jobId: job.jobId })),
    )
      .then(() => undefined)
      .finally(() => void queryClient.invalidateQueries({ queryKey: queryRoots.scanStatus }));

  return {
    known: state.known,
    lastRun: state.lastRun,
    active: live.length > 0,
    paused: live.some((job) => job.status === "paused"),
    queued: live.length > 0 && live.every((job) => job.waiting),
    percent,
    processed,
    total,
    pause: () => act("running", "scan.pause"),
    resume: () => act("paused", "scan.resume"),
  };
}
