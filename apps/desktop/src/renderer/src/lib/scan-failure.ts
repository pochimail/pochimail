import { useSyncExternalStore } from "react";

/** Why a scan stopped, as `ScanFailed` reports it. */
export type ScanFailureReason =
  | "offline"
  | "rate-limited"
  | "auth-expired"
  | "model-unavailable"
  | "unknown";

/** The failure the status line speaks of: the newest one of any account. */
export type ScanFailure = { readonly reason: ScanFailureReason; readonly at: number };

type AccountFailures = Readonly<Record<string, ScanFailure>>;

let failures: AccountFailures = {};
let newest: ScanFailure | undefined;
const listeners = new Set<() => void>();

const publish = (next: AccountFailures) => {
  failures = next;
  newest = Object.values(next).reduce<ScanFailure | undefined>(
    (latest, failure) => (latest === undefined || failure.at >= latest.at ? failure : latest),
    undefined,
  );
  for (const listener of listeners) listener();
};

/** Each account keeps its own failure, so one account failing another way never hides that another is offline. */
export const recordScanFailure = (reason: ScanFailureReason, accountId: string): void =>
  publish({ ...failures, [accountId]: { reason, at: Date.now() } });

/** The person retried, or a scan ended well: forget the failures of these accounts, or of every account. */
export const clearScanFailure = (accountIds?: readonly string[]): void =>
  publish(
    accountIds === undefined
      ? {}
      : Object.fromEntries(Object.entries(failures).filter(([id]) => !accountIds.includes(id))),
  );

/** The accounts whose scan stopped for lack of network. */
export const offlineAccountIds = (): string[] =>
  Object.entries(failures).flatMap(([id, failure]) => (failure.reason === "offline" ? [id] : []));

/** The newest failure, until it is retried or outlived: one process-wide value, so every screen agrees. */
export function useScanFailure(): ScanFailure | undefined {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => newest,
  );
}
