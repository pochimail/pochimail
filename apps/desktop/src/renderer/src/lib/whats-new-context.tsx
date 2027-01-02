import { EMAIL_TYPES, type EmailType } from "@pochimail/classification/model/email-type";
import { useQuery } from "@tanstack/react-query";
import { useRouterState } from "@tanstack/react-router";
import { createContext, type ReactNode, useContext, useEffect, useMemo, useState } from "react";
import { CLEANUP_TYPES } from "#shared/cleanup-moves.ts";
import { isCleanupType, type MoveTarget } from "./cleanup-types.ts";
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
  readonly news: NewSince | null;
  readonly finishedAt: number | null;
};

const WhatsNewContext = createContext<WhatsNew | undefined>(undefined);

const OVERVIEW = "/overview";
const COUNTED_ONLY = EMAIL_TYPES.filter((type) => !isCleanupType(type));

const typesShown = (pathname: string, move: MoveTarget | undefined): readonly EmailType[] => {
  if (pathname === "/cleanup") return CLEANUP_TYPES;
  return move === undefined || move === "all" ? [] : [move];
};

export function WhatsNewProvider({ children }: { readonly children: ReactNode }) {
  const client = useWorkerClient();
  const progress = useSeenProgress();
  const { list, accountIds, loaded } = useSelectedAccounts();
  const scan = useScanStatus(accountIds);
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const move = useRouterState({ select: (state) => state.location.search.move });
  const [checks, setChecks] = useState(readLastChecks);
  const [finishedAt, setFinishedAt] = useState<number | null>(null);
  const [shownPath, setShownPath] = useState(pathname);

  const known = loaded ? list.map((account) => account.id) : undefined;
  const recorded = recordFinishes(checks, progress, known);
  let next = recorded.checks;
  const finished =
    recorded.finishedAt === null ? finishedAt : Math.max(finishedAt ?? 0, recorded.finishedAt);
  if (known !== undefined) next = keepAccounts(next, known);
  for (const opened of typesShown(pathname, move)) next = markOpened(next, accountIds, opened);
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
