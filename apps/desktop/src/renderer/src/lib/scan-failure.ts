import { useSyncExternalStore } from "react";

/** Why the last scan stopped, as `ScanFailed` reports it; `undefined` until one fails and again once the person retries. */
export type ScanFailureReason =
  | "offline"
  | "rate-limited"
  | "auth-expired"
  | "model-unavailable"
  | "unknown";

let failure: ScanFailureReason | undefined;
const listeners = new Set<() => void>();

const publish = (next: ScanFailureReason | undefined) => {
  failure = next;
  for (const listener of listeners) listener();
};

export const recordScanFailure = (reason: ScanFailureReason): void => publish(reason);
export const clearScanFailure = (): void => publish(undefined);

/** The scan dock's error state: one process-wide value, so every screen's dock agrees. */
export function useScanFailure(): ScanFailureReason | undefined {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => failure,
  );
}
