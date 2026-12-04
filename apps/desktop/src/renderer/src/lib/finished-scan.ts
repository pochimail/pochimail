import type { LastScan } from "./last-scan-store.ts";
import type { ScanProgressEvent } from "./scan-status-types.ts";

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
