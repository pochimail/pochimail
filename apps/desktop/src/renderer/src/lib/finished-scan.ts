import type { LastScan } from "./last-scan-store.ts";
import type { LastRun, ScanProgressEvent } from "./scan-status-types.ts";

export type SeenProgress = { readonly event: ScanProgressEvent; readonly at: number };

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
