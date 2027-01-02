import { useSyncExternalStore } from "react";
import type { OutputOf } from "#shared/ipc/contract.ts";
import type { SCAN_FAILURES } from "#shared/ipc/schema-parts.ts";

export type SignInLoss = OutputOf<"app.state">["needsReauth"][number]["reason"];

export type ScanFailureReason = (typeof SCAN_FAILURES)[number] | SignInLoss;

export type ScanFailure = {
  readonly reason: ScanFailureReason;
  readonly at: number;
  readonly resumeAt?: number | undefined;
  readonly afterFirstRead: boolean;
};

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

export const recordScanFailure = (
  reason: ScanFailureReason,
  accountId: string,
  { resumeAt, afterFirstRead = false }: Partial<ScanFailure> = {},
): void =>
  publish({ ...failures, [accountId]: { reason, at: Date.now(), resumeAt, afterFirstRead } });

export const clearScanFailure = (accountIds?: readonly string[]): void =>
  publish(
    accountIds === undefined
      ? {}
      : Object.fromEntries(Object.entries(failures).filter(([id]) => !accountIds.includes(id))),
  );

export const offlineAccountIds = (): string[] =>
  Object.entries(failures).flatMap(([id, failure]) => (failure.reason === "offline" ? [id] : []));

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export function useScanFailure(): ScanFailure | undefined {
  return useSyncExternalStore(subscribe, () => newest);
}

export function useFailedAccountIds(): readonly string[] {
  return Object.keys(useSyncExternalStore(subscribe, () => failures));
}
