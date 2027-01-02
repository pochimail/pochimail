import type { OutputOf } from "#shared/ipc/contract.ts";

export type OverviewData = OutputOf<"overview.get">;

export type OverviewView = "loading" | "error" | "syncing" | "stopped" | "content";

export const overviewView = (
  data: OverviewData | undefined,
  failed: boolean,
  hasAccount: boolean,
  check: { readonly known: boolean; readonly busy: boolean; readonly stopped: boolean },
): OverviewView => {
  if (data === undefined) return failed ? "error" : "loading";
  if (data.scanned > 0) return "content";
  if (!hasAccount) return "loading";
  if (check.busy) return "syncing";
  if (!check.known) return "loading";
  return check.stopped ? "stopped" : "content";
};
