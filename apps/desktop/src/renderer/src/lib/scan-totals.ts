import type { SeenProgress } from "./finished-scan.ts";
import type { ScanJob } from "./scan-status-types.ts";

export function scanTotals(
  jobs: readonly ScanJob[],
  progress: Readonly<Record<string, SeenProgress>>,
  accountIds: readonly string[],
) {
  const live = jobs.filter((job) => accountIds.includes(job.accountId));
  const events = Object.values(progress)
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
  return { live, processed, total, percent };
}
