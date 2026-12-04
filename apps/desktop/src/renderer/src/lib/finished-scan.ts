import type { LastScan } from "./last-scan-store.ts";
import type { LastRun, ScanProgressEvent } from "./scan-status-types.ts";

/** The last event of an account's scan and when it arrived. */
export type SeenProgress = { readonly event: ScanProgressEvent; readonly at: number };

/**
 * The scan that just ended in this session: every account that reported has reported `done`. The time is the last
 * `done` and the count is the sum over the accounts. `null` while any account is still reading, or none has reported.
 */
export function finishedScan(
  seen: Readonly<Record<string, SeenProgress>>,
  accountIds: readonly string[],
): LastScan | null {
  const reported = accountIds.flatMap((id) => (seen[id] === undefined ? [] : [seen[id]]));
  if (reported.length === 0 || reported.some(({ event }) => event.phase !== "done")) return null;
  return {
    at: Math.max(...reported.map(({ at }) => at)),
    processed: reported.reduce((sum, { event }) => sum + event.processed, 0),
  };
}

/**
 * The newest scan that ended: the one this session saw end, else the newer of the one kept on this device and the
 * worker's last digest (generated when a scan ends, so it answers for a scan that ended before this screen opened).
 */
export function latestRun(
  finished: LastScan | null,
  stored: LastScan | null,
  digestAt: string | undefined,
): LastRun | null {
  if (finished !== null) return finished;
  const generated = digestAt === undefined ? Number.NaN : Date.parse(digestAt);
  const fromDigest = Number.isNaN(generated) ? null : { at: generated, processed: null };
  if (fromDigest === null) return stored;
  return stored !== null && stored.at >= fromDigest.at ? stored : fromDigest;
}
