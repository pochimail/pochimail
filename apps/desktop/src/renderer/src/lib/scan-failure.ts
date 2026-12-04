import { useSyncExternalStore } from "react";

/** Why the last scan stopped, as `ScanFailed` reports it. */
export type ScanFailureReason =
  | "offline"
  | "rate-limited"
  | "auth-expired"
  | "model-unavailable"
  | "unknown";

export type ScanFailure = {
  readonly reason: ScanFailureReason;
  readonly at: number;
  /** The accounts whose scan stopped for this reason. */
  readonly accountIds: readonly string[];
};

let failure: ScanFailure | undefined;
const listeners = new Set<() => void>();

const publish = (next: ScanFailure | undefined) => {
  failure = next;
  for (const listener of listeners) listener();
};

export const recordScanFailure = (reason: ScanFailureReason, accountId: string): void => {
  const same = failure?.reason === reason ? failure.accountIds : [];
  publish({ reason, at: Date.now(), accountIds: [...new Set([...same, accountId])] });
};
export const readScanFailure = (): ScanFailure | undefined => failure;
export const clearScanFailure = (): void => publish(undefined);

/** The last failure, until the person retries: one process-wide value, so every screen agrees. */
export function useScanFailure(): ScanFailure | undefined {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => failure,
  );
}
