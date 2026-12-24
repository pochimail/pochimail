import { logFailure } from "#renderer/lib/log-failure.ts";
import type { RpcClient } from "#shared/ipc/client.ts";
import { clearScanFailure, offlineAccountIds, recordScanFailure } from "./scan-failure.ts";

export async function resumeScansAfterOffline(client: RpcClient): Promise<void> {
  const stopped = offlineAccountIds();
  if (stopped.length === 0) return;
  clearScanFailure(stopped);
  const jobs = await client.call("scan.status", { accountIds: stopped }).catch((error: unknown) => {
    logFailure("scan.status", error);
    return undefined;
  });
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
        client.call("scan.start", { accountId }).catch((error: unknown) => {
          logFailure("scan.start", error);
          failedToAsk(accountId);
        }),
      ),
  );
}

export async function checkMailAtLaunch(client: RpcClient): Promise<void> {
  const { results } = await client.call("sync.now", {});
  for (const { accountId, result } of results)
    if (result.status === "offline")
      recordScanFailure("offline", accountId, { afterFirstRead: true });
}
