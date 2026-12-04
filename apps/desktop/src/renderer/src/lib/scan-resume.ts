import type { RpcClient } from "#shared/ipc/client.ts";
import { clearScanFailure, offlineAccountIds, recordScanFailure } from "./scan-failure.ts";

/**
 * The network is back: starts again the scans that stopped for lack of it, and only those. An account with a live
 * scan (it carried on by itself, or it is paused) is left alone, and nothing else starts a scan by itself. A failed
 * start is recorded as a failure, so the status line says so and offers Retry.
 */
export async function resumeScansAfterOffline(client: RpcClient): Promise<void> {
  const stopped = offlineAccountIds();
  if (stopped.length === 0) return;
  clearScanFailure(stopped);
  const jobs = await client.call("scan.status", { accountIds: stopped }).catch(() => undefined);
  const failedToAsk = (accountId: string) => recordScanFailure("unknown", accountId);
  if (jobs === undefined) {
    for (const accountId of stopped) failedToAsk(accountId);
    return;
  }
  const live = new Set(jobs.map((job) => job.accountId));
  await Promise.all(
    stopped
      .filter((accountId) => !live.has(accountId))
      .map((accountId) =>
        client.call("scan.start", { accountId }).catch(() => failedToAsk(accountId)),
      ),
  );
}
