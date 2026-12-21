import { EmptyState } from "@pochimail/ui/components/empty-state";
import { AnimationsContext } from "@pochimail/ui/hooks/use-motion";
import { type T, useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useInfiniteQuery } from "@tanstack/react-query";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { type ReactNode, use } from "react";
import { CleanupMasthead } from "#renderer/lib/cleanup-masthead.tsx";
import { type Cleanup, holdsMoves, type Reading } from "#renderer/lib/moves.ts";
import { useSignedOut } from "#renderer/lib/needs-reauth.tsx";
import { PageBody } from "#renderer/lib/page-body.tsx";
import { activityQuery } from "#renderer/lib/query/activity-query.ts";
import { type PochiWords, readingWords } from "#renderer/lib/reading-copy.ts";
import { type CleanupMoves, useCleanupMoves } from "#renderer/lib/use-cleanup-moves.ts";
import { useSelectedAccounts } from "#renderer/lib/use-selected-accounts.ts";
import { useWorkerClient } from "#renderer/lib/worker-context.tsx";
import { CleanupDone, isDone } from "./cleanup-done.tsx";
import { ReadyMoves, shimmers, WaitingMoves } from "./cleanup-moves.tsx";
import { AfterAMove, NextTime, WhenTheReadEnds } from "./cleanup-next.tsx";
import { MailBar } from "./mail-bar.tsx";

function Still({ when, children }: { readonly when: boolean; readonly children: ReactNode }) {
  const motion = use(AnimationsContext);
  return <AnimationsContext value={when ? "still" : motion}>{children}</AnimationsContext>;
}

function Ready({
  cleanup,
  reading,
  done,
  t,
}: {
  readonly cleanup: Cleanup;
  readonly reading: Reading | null;
  readonly done: boolean;
  readonly t: T;
}) {
  if (holdsMoves(reading)) {
    return (
      <>
        {(cleanup.emails > 0 || reading.toGo !== 0) && (
          <MailBar cleanup={cleanup} toGo={reading.toGo} t={t} />
        )}
        <WaitingMoves cleanup={cleanup} t={t} />
        <WhenTheReadEnds t={t} />
      </>
    );
  }
  if (done) {
    return (
      <>
        <CleanupDone cleanup={cleanup} t={t} />
        <NextTime yourCall={cleanup.yourCall !== null} t={t} />
      </>
    );
  }
  return (
    <>
      {cleanup.emails > 0 && <MailBar cleanup={cleanup} toGo={0} t={t} />}
      <ReadyMoves cleanup={cleanup} t={t} />
      {cleanup.moves.length > 0 && <AfterAMove t={t} />}
    </>
  );
}

function noteOf(moves: CleanupMoves, t: T): string | undefined {
  if (moves.status !== "ready") return undefined;
  return [
    t("cleanup.emails", { count: moves.cleanup.emails }),
    ...(moves.accounts > 1 ? [t("cleanup.accounts", { count: moves.accounts })] : []),
  ].join(" · ");
}

function wordsOf(
  moves: CleanupMoves,
  reading: Reading | null,
  state: { readonly done: boolean; readonly cleared: number; readonly signedOut: boolean },
  t: T,
): PochiWords | undefined {
  if (reading !== null && moves.status !== "noAccount" && moves.status !== "error")
    return readingWords(reading, t);
  if (moves.status === "pending") return { pose: "thinking", title: t("cleanup.mast.loading") };
  if (moves.status !== "ready") return undefined;
  if (state.done)
    return {
      pose: "celebrate",
      title: t("cleanup.done.title"),
      detail: t("cleanup.done.detail", { count: state.cleared }),
    };
  return {
    pose: state.signedOut ? "signedOut" : "idle",
    title: t("cleanup.pochi.title", {
      count: moves.cleanup.moves.length,
      emails: moves.cleanup.cleared,
    }),
    detail: t("cleanup.pochi.detail"),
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
  const activity = useInfiniteQuery({
    ...activityQuery(useWorkerClient(), account, undefined),
    enabled: done,
  });
  const cleared = (activity.data?.pages[0]?.days ?? []).reduce((sum, day) => sum + day.emails, 0);
  const note = held === null ? noteOf(moves, t) : t("cleanup.read", { count: held.read });
  const words = wordsOf(moves, reading, { done, cleared, signedOut: signedOut.length > 0 }, t);
  return (
    <Still when={held?.state === "paused"}>
      <main className="@container flex w-full flex-col">
        <CleanupMasthead title={t("nav.cleanUp")} note={note} words={words} />
        <PageBody page="cleanup">
          {moves.status === "noAccount" && (
            <EmptyState
              role="status"
              object="pigeonholes"
              title={t("state.emptyCategory.title")}
              description={t("state.emptyCategory.body")}
              action={{
                label: t("action.backToOverview"),
                onClick: () => void navigate({ to: "/overview" }),
              }}
            />
          )}
          {moves.status === "error" && (
            <EmptyState
              role="alert"
              object="pigeonholes"
              title={t("cleanup.error")}
              action={{ label: t("overview.retry"), onClick: moves.retry }}
            />
          )}
          {moves.status === "pending" && (
            <ul aria-hidden className="m-0 flex list-none flex-col gap-2.5 p-0">
              {shimmers(0)}
            </ul>
          )}
          {moves.status === "ready" && (
            <Ready cleanup={moves.cleanup} reading={reading} done={done} t={t} />
          )}
        </PageBody>
      </main>
    </Still>
  );
}
