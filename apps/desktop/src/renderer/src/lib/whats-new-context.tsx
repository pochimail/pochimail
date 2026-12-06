import {
  EMAIL_TYPES,
  type EmailType,
  emailTypeSchema,
} from "@pochimail/classification/model/email-type";
import { useQuery } from "@tanstack/react-query";
import { useRouterState } from "@tanstack/react-router";
import { createContext, type ReactNode, useContext, useEffect, useMemo, useState } from "react";
import { isCleanupType } from "./cleanup-types.ts";
import { queryKeys } from "./query/keys.ts";
import { useScanStatus, useSeenProgress } from "./scan-status.tsx";
import { useSelectedAccounts } from "./use-selected-accounts.ts";
import {
  arrivalWindows,
  keepAccounts,
  markOpened,
  type NewSince,
  newSince,
  recordFinishes,
} from "./whats-new.ts";
import { readLastChecks, writeLastChecks } from "./whats-new-store.ts";
import { useWorkerClient } from "./worker-context.tsx";

type WhatsNew = {
  /** What is new over the selected accounts and not looked at yet; `null` when nothing is, or while a scan runs. */
  readonly news: NewSince | null;
  /** When the newest check seen ending in this session ended, a first scan aside; `null` before one does. */
  readonly finishedAt: number | null;
};

const WhatsNewContext = createContext<WhatsNew | undefined>(undefined);

/** Types with no section are seen on the Overview, so leaving it stops pointing out their new mail (ADR 0021). */
const OVERVIEW = "/overview";
const COUNTED_ONLY = EMAIL_TYPES.filter((type) => !isCleanupType(type));

const typeOfPath = (pathname: string): EmailType | undefined => {
  const parsed = emailTypeSchema.safeParse(/^\/type\/([^/]+)$/.exec(pathname)?.[1]);
  return parsed.success ? parsed.data : undefined;
};

/**
 * One owner of each account's last check: a finished scan moves what new mail counts from to that check's start,
 * opening a section (or leaving the Overview, for types with no section) stops pointing out its new mail, and a
 * removed account's record goes. Kept on this device.
 */
export function WhatsNewProvider({ children }: { readonly children: ReactNode }) {
  const client = useWorkerClient();
  const progress = useSeenProgress();
  const { list, accountIds, loaded } = useSelectedAccounts();
  const scan = useScanStatus(accountIds);
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const [checks, setChecks] = useState(readLastChecks);
  const [finishedAt, setFinishedAt] = useState<number | null>(null);
  const [shownPath, setShownPath] = useState(pathname);

  const known = loaded ? list.map((account) => account.id) : undefined;
  const recorded = recordFinishes(checks, progress, known);
  let next = recorded.checks;
  const finished =
    recorded.finishedAt === null ? finishedAt : Math.max(finishedAt ?? 0, recorded.finishedAt);
  if (known !== undefined) next = keepAccounts(next, known);
  const opened = typeOfPath(pathname);
  if (opened !== undefined) next = markOpened(next, accountIds, opened);
  if (pathname !== shownPath) {
    if (shownPath === OVERVIEW)
      for (const type of COUNTED_ONLY) next = markOpened(next, accountIds, type);
    setShownPath(pathname);
  }
  if (next !== checks) setChecks(next);
  if (finished !== finishedAt) setFinishedAt(finished);

  useEffect(() => writeLastChecks(checks), [checks]);

  const windows = arrivalWindows(checks, accountIds);
  const arrivals = useQuery({
    queryKey: queryKeys.arrivals(windows),
    queryFn: () => client.call("mailbox.arrivals", { windows }),
    enabled: windows.length > 0,
  });
  const quiet = scan.active || windows.length === 0;
  const value = useMemo<WhatsNew>(
    () => ({
      news: quiet || arrivals.data === undefined ? null : newSince(checks, arrivals.data),
      finishedAt,
    }),
    [quiet, arrivals.data, checks, finishedAt],
  );

  return <WhatsNewContext.Provider value={value}>{children}</WhatsNewContext.Provider>;
}

export function useWhatsNew(): WhatsNew {
  const value = useContext(WhatsNewContext);
  if (value === undefined) throw new Error("useWhatsNew requires WhatsNewProvider");
  return value;
}
