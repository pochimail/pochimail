import { Masthead, MastheadHeader, MastheadTitle } from "@pochimail/ui/components/masthead";
import { Skeleton } from "@pochimail/ui/components/skeleton";
import { type T, useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useQuery } from "@tanstack/react-query";
import { useSearch } from "@tanstack/react-router";
import { type Cleanup, holdsMoves, type Reading } from "#renderer/lib/moves.ts";
import { useSignedOut } from "#renderer/lib/needs-reauth.tsx";
import { PageBody } from "#renderer/lib/page-body.tsx";
import { PageSay } from "#renderer/lib/page-say.tsx";
import {
  failedRead,
  heldBy,
  type PageState,
  useInterruption,
  withInterruption,
} from "#renderer/lib/page-state.ts";
import { activityStartedQuery } from "#renderer/lib/query/activity-query.ts";
import { type PochiWords, readingWords } from "#renderer/lib/reading-copy.ts";
import { Still } from "#renderer/lib/still.tsx";
import { UnreadState } from "#renderer/lib/unread-state.tsx";
import { type CleanupMoves, useCleanupMoves } from "#renderer/lib/use-cleanup-moves.ts";
import { useSelectedAccounts } from "#renderer/lib/use-selected-accounts.ts";
import { useWorkerClient } from "#renderer/lib/worker-context.tsx";
import { ActivityLink, holdsMail, isDone, MailStays, NothingLeft } from "./cleanup-done.tsx";
import { moveSkeletons, ReadyMoves, WaitingMoves } from "./cleanup-moves.tsx";
import { MailBar } from "./mail-bar.tsx";

/** The moves while the mail is still being read: what is counted so far, and nothing to press. */
function Held({ cleanup, toGo }: { readonly cleanup: Cleanup; readonly toGo: number | null }) {
  return (
    <>
      {(cleanup.emails > 0 || toGo !== 0) && <MailBar cleanup={cleanup} toGo={toGo} />}
      <WaitingMoves cleanup={cleanup} />
    </>
  );
}

function Ready({ cleanup }: { readonly cleanup: Cleanup }) {
  return (
    <>
      {cleanup.emails > 0 && <MailBar cleanup={cleanup} toGo={0} />}
      <ReadyMoves cleanup={cleanup} />
    </>
  );
}

function doneWords(
  cleanup: Cleanup,
  started: { readonly data: boolean | undefined; readonly isError: boolean },
  t: T,
): PochiWords | undefined {
  if (started.isError) return undefined;
  if (started.data === undefined) return { pose: "thinking", title: t("cleanup.mast.loading") };
  return {
    pose: started.data ? "celebrate" : "idle",
    title: t(started.data ? "cleanup.done.title" : "cleanup.none.title"),
    ...(started.data || holdsMail(cleanup) ? { detail: t("cleanup.done.empty") } : {}),
  };
}

function wordsOf(
  moves: CleanupMoves,
  reading: Reading | null,
  state: {
    readonly done: boolean;
    readonly started: Parameters<typeof doneWords>[1];
    readonly signedOut: boolean;
  },
  t: T,
): PochiWords | undefined {
  if (reading !== null && moves.status !== "noAccount" && moves.status !== "error")
    return readingWords(reading, t);
  if (moves.status === "pending") return { pose: "thinking", title: t("cleanup.mast.loading") };
  if (moves.status !== "ready") return undefined;
  if (state.done) return doneWords(moves.cleanup, state.started, t);
  return {
    pose: state.signedOut ? "signedOut" : "idle",
    title: t("cleanup.pochi.title", { emails: moves.cleanup.cleared }),
  };
}

export function CleanupPage() {
  const t = useT();
  const moves = useCleanupMoves();
  const { reading } = moves;
  const held = holdsMoves(reading) ? reading : null;
  const { accountIds } = useSelectedAccounts();
  const signedOut = useSignedOut(accountIds);
  const interrupted = useInterruption(accountIds);
  const done =
    moves.status === "ready" && reading === null && signedOut.length === 0 && isDone(moves.cleanup);
  const { account } = useSearch({ strict: false });
  const client = useWorkerClient();
  const started = useQuery({ ...activityStartedQuery(client, account), enabled: done });
  const moved = started.data === true;
  // Something to show once all is cleared: mail that stays, or what was moved.
  const stays = moved || (moves.status === "ready" && holdsMail(moves.cleanup));
  const stuck = heldBy(interrupted, held?.state);
  const says: PageState | undefined =
    moves.status === "error"
      ? failedRead(t("cleanup.error"), moves.retry, t)
      : withInterruption(
          wordsOf(moves, reading, { done, started, signedOut: signedOut.length > 0 }, t),
          stuck,
        );
  return (
    <Still when={held?.state === "paused"}>
      <main className="@container flex w-full flex-col">
        <Masthead universe="cleanup">
          <MastheadHeader>
            <MastheadTitle>{t("nav.cleanUp")}</MastheadTitle>
          </MastheadHeader>
          {says !== undefined && <PageSay state={says} />}
        </Masthead>
        <PageBody page="cleanup">
          {moves.status === "error" && <UnreadState object="pigeonholes" />}
          {moves.status === "pending" && (
            <div aria-hidden className="flex flex-col gap-6.5">
              <Skeleton className="h-10" />
              <div className="flex flex-col gap-2.5">
                <Skeleton className="h-6 w-1/3" />
                <ul className="m-0 flex list-none flex-col gap-2.5 p-0">{moveSkeletons(0)}</ul>
              </div>
            </div>
          )}
          {moves.status === "ready" && held !== null && (
            <Held cleanup={moves.cleanup} toGo={held.toGo} />
          )}
          {moves.status === "ready" && held === null && !done && <Ready cleanup={moves.cleanup} />}
          {moves.status === "ready" && done && !stays && <NothingLeft />}
          {moves.status === "ready" && done && stays && (
            <MailStays cleanup={moves.cleanup}>{moved && <ActivityLink />}</MailStays>
          )}
        </PageBody>
      </main>
    </Still>
  );
}
