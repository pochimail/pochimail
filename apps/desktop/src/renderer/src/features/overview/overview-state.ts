import type { OutputOf } from "#shared/ipc/contract.ts";

export type OverviewData = OutputOf<"overview.get">;

export type OverviewView = "loading" | "error" | "empty" | "syncing" | "content";

/** What the screen shows: skeletons until the first answer, an error with retry when the first answer failed, the connect prompt only when there is no account, the syncing state for an account with no emails yet, else the figures. */
export const overviewView = (
  data: OverviewData | undefined,
  failed: boolean,
  hasAccount: boolean,
): OverviewView => {
  if (data === undefined) return failed ? "error" : "loading";
  if (data.scanned > 0) return "content";
  return hasAccount ? "syncing" : "empty";
};
