import type { OutputOf } from "#shared/ipc/contract.ts";

export type OverviewData = OutputOf<"overview.get">;

export type OverviewView = "loading" | "error" | "empty" | "syncing" | "content";

export const overviewView = (
  data: OverviewData | undefined,
  failed: boolean,
  hasAccount: boolean,
): OverviewView => {
  if (data === undefined) return failed ? "error" : "loading";
  if (data.scanned > 0) return "content";
  return hasAccount ? "syncing" : "empty";
};
