import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { useState } from "react";
import { useAccountStates } from "#renderer/lib/account-states.ts";
import { withMove } from "#renderer/lib/nav-search.ts";
import { useReconnect, useSignedOut } from "#renderer/lib/needs-reauth.tsx";
import { PageBody } from "#renderer/lib/page-body.tsx";
import { justChecked } from "#renderer/lib/scan-line-view.ts";
import { useSeenProgress } from "#renderer/lib/scan-status.tsx";
import { Still } from "#renderer/lib/still.tsx";
import { useFollowedSenders } from "#renderer/lib/use-followed-senders.ts";
import { useNow } from "#renderer/lib/use-now.ts";
import { useScanLine } from "#renderer/lib/use-scan-line.ts";
import { useSelectedAccounts } from "#renderer/lib/use-selected-accounts.ts";
import { alongsideOf, failedCheck, type MastheadAction, mastheadView } from "./masthead-view.ts";
import { NoFiguresState } from "./no-figures-state.tsx";
import { OverviewContent } from "./overview-content.tsx";
import { OverviewLoading } from "./overview-loading.tsx";
import { OverviewMasthead } from "./overview-masthead.tsx";
import { rowCopy } from "./plan-copy.ts";
import { type AttentionFilter, type PlanItem, planItems } from "./plan-view.ts";
import { useSenderQuestion } from "./sender-question.tsx";
import { useContentPending } from "./use-overview-queries.ts";
import { useToday } from "./use-today.ts";
import type { OpenedSender } from "./waiting-pages.ts";
import { WaitingSheet } from "./waiting-sheet.tsx";

export function OverviewPage() {
  const t = useT();
  const navigate = useNavigate();
  const { account } = useSearch({ strict: false });
  const { list, selected, accountIds, loaded } = useSelectedAccounts();
  const stateOf = useAccountStates();
  const progress = useSeenProgress();
  const alongside = alongsideOf(
    selected ?? undefined,
    list.map((item) => ({
      id: item.id,
      address: item.displayName,
      state: stateOf(item.id),
      total: progress[item.id]?.event.total ?? null,
    })),
  );
  const line = useScanLine(accountIds);
  const { overview, view, today, moves, retry, sorted, scan } = useToday(
    account,
    accountIds,
    loaded,
    alongside !== undefined,
    line.stopped,
  );
  const signedOut = useSignedOut(accountIds);
  const reconnect = useReconnect();
  const now = useNow();
  const question = useSenderQuestion(account);
  const followed = useFollowedSenders(account);
  const [sheet, setSheet] = useState((): AttentionFilter | null => null);
  const [person, setPerson] = useState((): OpenedSender | null => null);
  const lost = list.find((item) => signedOut.includes(item.id));
  const checked = justChecked(scan.lastRun, now) ? "done" : undefined;
  const masthead =
    today &&
    mastheadView(today, {
      paused: scan.paused ? { read: scan.processed, total: scan.total } : undefined,
      offline: line.view.status === "offline",
      failed: failedCheck(line),
      signedOut: lost && { accountId: lost.id, name: lost.displayName },
      alongside,
      check: scan.active ? "running" : checked,
    });
  const open = (item: PlanItem) =>
    item.kind === "attention"
      ? setSheet(item.id)
      : void navigate({ to: ".", search: withMove(item.id) });
  const act = (action: MastheadAction) => {
    if (action.kind === "open") open(action.target);
    else if (action.kind === "signIn") void reconnect(action.accountId);
    else if (action.kind === "retry") line.act();
    else void scan.resume();
  };
  const pending = useContentPending(
    account,
    accountIds,
    today?.line.kind === "quiet",
    overview.data?.waiting ?? 0,
  );
  const loading = view === "loading" || (view === "content" && (today === undefined || pending));
  const sheetItem =
    overview.data && planItems(overview.data, moves).find((item) => item.id === sheet);
  const closeSheet = () => {
    setSheet(null);
    setPerson(null);
  };

  return (
    <Still when={masthead?.kind === "paused"}>
      <main className="@container flex w-full flex-col">
        <OverviewMasthead view={masthead} question={question} followed={followed} onAct={act} />
        <PageBody page="overview">
          {loading && <OverviewLoading />}
          <NoFiguresState
            view={view}
            onRetry={retry}
            onConnect={() => void navigate({ to: "/connect" })}
            stopped={line}
          />
          {!loading && view === "content" && today !== undefined && overview.data !== undefined && (
            <OverviewContent
              today={today}
              data={overview.data}
              account={account}
              accountIds={accountIds}
              loaded={loaded}
              sorted={sorted}
              found={moves}
              alongside={alongside}
              onOpen={open}
              onOpenSheet={setSheet}
              onOpenPerson={(opened) => {
                setSheet("waiting");
                setPerson(opened);
              }}
            />
          )}
        </PageBody>
        <WaitingSheet
          filter={sheet}
          person={person}
          onPerson={setPerson}
          description={sheetItem && rowCopy(sheetItem, t).sentence}
          onClose={closeSheet}
        />
      </main>
    </Still>
  );
}
