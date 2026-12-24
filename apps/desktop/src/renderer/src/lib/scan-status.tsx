import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createContext, type ReactNode, useContext, useEffect, useMemo, useState } from "react";
import { finishedScan, latestRun, type SeenProgress } from "./finished-scan.ts";
import { readLastScan, writeLastScan } from "./last-scan-store.ts";
import { accountsQuery } from "./query/account-queries.ts";
import { queryKeys, queryRoots } from "./query/keys.ts";
import type { LastRun, ScanJob } from "./scan-status-types.ts";
import { useWorkerClient } from "./worker-context.tsx";

const REFRESH_EVERY_MS = 1000;

type ScanState = {
  readonly jobs: readonly ScanJob[];
  readonly lastRun: LastRun | null;
  readonly progress: Readonly<Record<string, SeenProgress>>;
};

const ScanStateContext = createContext<ScanState | undefined>(undefined);

type ScanAction = () => Promise<void>;

export type ScanStatus = {
  readonly active: boolean;
  readonly paused: boolean;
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
    let last = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const refresh = () => {
      if (timer !== undefined) clearTimeout(timer);
      last = Date.now();
      timer = undefined;
      void queryClient.invalidateQueries({ queryKey: queryRoots.overview });
      void queryClient.invalidateQueries({ queryKey: queryRoots.scanStatus });
    };
    const stops = accountIds.map((accountId) =>
      client.subscribe(
        "scan.progress",
        { accountId },
        (event) => {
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

  const live = state.jobs.filter((job) => accountIds.includes(job.accountId));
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
      .finally(() => void queryClient.invalidateQueries({ queryKey: queryRoots.scanStatus }));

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
