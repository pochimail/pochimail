import type { RpcClient } from "#shared/ipc/client.ts";
import { clearScanFailure, readScanFailure, recordScanFailure } from "./scan-failure.ts";

/**
 * The network is back: starts again the scans that stopped for lack of it, and only those. Nothing else starts a scan
 * by itself. A start that fails is recorded as a failure, so the status line says so and offers Retry.
 */
export async function resumeScansAfterOffline(client: RpcClient): Promise<void> {
  const failure = readScanFailure();
  if (failure?.reason !== "offline") return;
  clearScanFailure();
  await Promise.all(
    failure.accountIds.map((accountId) =>
      client.call("scan.start", { accountId }).catch(() => recordScanFailure("unknown", accountId)),
    ),
  );
}
