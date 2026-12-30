import { Button } from "@pochimail/ui/components/button";
import {
  EmptyState,
  EmptyStateActions,
  EmptyStateTitle,
} from "@pochimail/ui/components/empty-state";
import { MastheadDescription, MastheadTitle } from "@pochimail/ui/components/masthead";
import { Skeleton } from "@pochimail/ui/components/skeleton";
import { type T, useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useQuery } from "@tanstack/react-query";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { CleanupMasthead } from "#renderer/lib/cleanup-masthead.tsx";
import { EmptyCategoryState } from "#renderer/lib/empty-category-state.tsx";
import { type Cleanup, holdsMoves, type Reading } from "#renderer/lib/moves.ts";
import { useSignedOut } from "#renderer/lib/needs-reauth.tsx";
import { PageBody } from "#renderer/lib/page-body.tsx";
import { activityStartedQuery } from "#renderer/lib/query/activity-query.ts";
import { type PochiWords, readingWords } from "#renderer/lib/reading-copy.ts";
import { Still } from "#renderer/lib/still.tsx";
import { type CleanupMoves, useCleanupMoves } from "#renderer/lib/use-cleanup-moves.ts";
import { useSelectedAccounts } from "#renderer/lib/use-selected-accounts.ts";
import { useWorkerClient } from "#renderer/lib/worker-context.tsx";
import { CleanupDone, isDone } from "./cleanup-done.tsx";
import { moveSkeletons, ReadyMoves, WaitingMoves } from "./cleanup-moves.tsx";
import { MailBar } from "./mail-bar.tsx";

function Ready({
  cleanup,
  reading,
  done,
  moved,
  t,
}: {
  readonly cleanup: Cleanup;
  readonly reading: Reading | null;
  readonly done: boolean;
  readonly moved: boolean;
  readonly t: T;
}) {
  if (holdsMoves(reading)) {
    return (
      <>
        {(cleanup.emails > 0 || reading.toGo !== 0) && (
          <MailBar cleanup={cleanup} toGo={reading.toGo} t={t} />
        )}
        <WaitingMoves cleanup={cleanup} t={t} />
      </>
    );
  }
  if (done) {
    return <CleanupDone cleanup={cleanup} moved={moved} t={t} />;
  }
  return (
    <>
      {cleanup.emails > 0 && <MailBar cleanup={cleanup} toGo={0} t={t} />}
      <ReadyMoves cleanup={cleanup} t={t} />
    </>
  );
}

function noteOf(moves: CleanupMoves, reading: Reading | null, t: T): string | undefined {
  if (moves.status !== "ready" || holdsMoves(reading)) return undefined;
  return t("cleanup.emails", { count: moves.cleanup.emails });
}

function doneWords(
  started: { readonly data: boolean | undefined; readonly isError: boolean },
  t: T,
): PochiWords | undefined {
  if (started.isError) return undefined;
  if (started.data === undefined) return { pose: "thinking", title: t("cleanup.mast.loading") };
  return {
    pose: started.data ? "celebrate" : "idle",
    title: t(started.data ? "cleanup.done.title" : "cleanup.none.title"),
  };
}

function wordsOf(
  moves: CleanupMoves,
  reading: Reading | null,
  state: {
    readonly done: boolean;
    readonly started: Parameters<typeof doneWords>[0];
    readonly signedOut: boolean;
  },
  t: T,
): PochiWords | undefined {
  if (reading !== null && moves.status !== "noAccount" && moves.status !== "error")
    return readingWords(reading, t);
  if (moves.status === "pending") return { pose: "thinking", title: t("cleanup.mast.loading") };
  if (moves.status !== "ready") return undefined;
  if (state.done) return doneWords(state.started, t);
  return {
    pose: state.signedOut ? "signedOut" : "idle",
    title: t("cleanup.pochi.title", { emails: moves.cleanup.cleared }),
  };
}

export function CleanupPage() {
  const t = useT();
  const navigate = useNavigate();
  const moves = useCleanupMoves();
  const { reading } = moves;
  const held = holdsMoves(reading) ? reading : null;
  const signedOut = useSignedOut(useSelectedAccounts().accountIds);
  const done =
    moves.status === "ready" && reading === null && signedOut.length === 0 && isDone(moves.cleanup);
  const { account } = useSearch({ strict: false });
  const client = useWorkerClient();
  const started = useQuery({ ...activityStartedQuery(client, account), enabled: done });
  const note = noteOf(moves, reading, t);
  const words = wordsOf(moves, reading, { done, started, signedOut: signedOut.length > 0 }, t);
  return (
    <Still when={held?.state === "paused"}>
      <main className="@container flex w-full flex-col">
        <CleanupMasthead words={words}>
          <MastheadTitle>{t("nav.cleanUp")}</MastheadTitle>
          {note !== undefined && <MastheadDescription>{note}</MastheadDescription>}
        </CleanupMasthead>
        <PageBody page="cleanup">
          {moves.status === "noAccount" && (
            <EmptyCategoryState onAction={() => void navigate({ to: "/overview" })} />
          )}
          {moves.status === "error" && (
            <EmptyState role="alert" object="pigeonholes">
              <EmptyStateTitle>{t("cleanup.error")}</EmptyStateTitle>
              <EmptyStateActions>
                <Button onClick={moves.retry}>{t("overview.retry")}</Button>
              </EmptyStateActions>
            </EmptyState>
          )}
          {moves.status === "pending" && (
            <div aria-hidden className="flex flex-col gap-6.5">
              <Skeleton className="h-10" />
              <div className="flex flex-col gap-2.5">
                <Skeleton className="h-6 w-1/3" />
                <ul className="m-0 flex list-none flex-col gap-2.5 p-0">{moveSkeletons(0)}</ul>
              </div>
            </div>
          )}
          {moves.status === "ready" && (
            <Ready
              cleanup={moves.cleanup}
              reading={reading}
              done={done}
              moved={started.data === true}
              t={t}
            />
          )}
        </PageBody>
      </main>
    </Still>
  );
}
