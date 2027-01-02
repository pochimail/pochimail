import type { AccountId } from "@pochimail/kernel/ids";

export type SyncResult =
  | { readonly status: "completed"; readonly stored: number; readonly restarted: boolean }
  | { readonly status: "first-scan" }
  | { readonly status: "paused" }
  | { readonly status: "rate-limited"; readonly resumeAt: string }
  | { readonly status: "needs-reauth" }
  | { readonly status: "offline" }
  | { readonly status: "failed" };

export interface SyncStatus {
  readonly accountId: AccountId;
  readonly running: boolean;
  readonly last: { readonly result: SyncResult; readonly at: string } | null;
  /** Old mail stays protected because reading its flags failed in a way waiting will not fix. */
  readonly flagsUnread: boolean;
}

export type SyncListener = (change: {
  readonly accountId: AccountId;
  readonly running: boolean;
  readonly result?: SyncResult;
}) => void;
