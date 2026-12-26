import { Button } from "@pochimail/ui/components/button";
import { MastheadActs, MastheadSay } from "@pochimail/ui/components/masthead";
import { PochiPresence } from "@pochimail/ui/components/pochi-presence";
import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { logFailure } from "#renderer/lib/log-failure.ts";
import { queryKeys, queryRoots } from "#renderer/lib/query/keys.ts";
import { scopeInput } from "#renderer/lib/query/overview-queries.ts";
import { useWorkerClient } from "#renderer/lib/worker-context.tsx";
import type { OutputOf } from "#shared/ipc/contract.ts";

type Question = NonNullable<OutputOf<"overview.ask">>;
type Answer = OutputOf<"cleanup.acceptSender">;

export function useSenderQuestion(accountId: string | undefined) {
  const client = useWorkerClient();
  const queryClient = useQueryClient();
  const asked = useQuery({
    queryKey: queryKeys.overviewAsk(accountId),
    queryFn: () => client.call("overview.ask", scopeInput(accountId)),
  });
  const refresh = () =>
    Promise.all(
      [queryRoots.overview, queryRoots.activity, queryRoots.review, queryRoots.mailbox].map(
        (queryKey) => queryClient.invalidateQueries({ queryKey }),
      ),
    );
  const press = useMutation({
    mutationFn: ({ accountId, senderHash }: Question) =>
      client.call("cleanup.acceptSender", { accountId, senderHash }),
    onError: (error) => logFailure("cleanup.acceptSender", error),
    onSettled: refresh,
  });
  const keep = useMutation({
    mutationFn: ({ accountId, messageId }: Question) =>
      client.call("cleanup.keep", { accountId, messageIds: [messageId] }),
    onError: (error) => logFailure("cleanup.keep", error),
    onSettled: refresh,
  });
  const undo = useMutation({
    mutationFn: (batchId: string) => client.call("cleanup.undo", { batchId }),
    onError: (error) => logFailure("cleanup.undo", error),
    onSuccess: () => press.reset(),
    onSettled: refresh,
  });

  const pressed = press.variables;
  const answer = press.data;
  const done =
    pressed !== undefined &&
    answer !== undefined &&
    answer.status !== "offline" &&
    answer.status !== "gone" &&
    (accountId === undefined || accountId === pressed.accountId);
  const question = done ? pressed : (asked.data ?? undefined);
  if (question === undefined) return undefined;
  return {
    question,
    answer: done ? answer : undefined,
    offline: answer?.status === "offline",
    failed: press.isError || keep.isError || undo.isError,
    busy: press.isPending || keep.isPending || undo.isPending,
    press: () => press.mutate(question),
    keep: () => keep.mutate(question),
    undo: (batchId: string) => undo.mutate(batchId),
  };
}

export type SenderQuestionState = NonNullable<ReturnType<typeof useSenderQuestion>>;

const answerTitle = (status: Answer["status"], sender: string, t: T): string => {
  if (status === "unsubscribed") return t("overview.asked.unsubscribed.title", { sender });
  return status === "failed"
    ? t("overview.asked.failed.title", { sender })
    : t("overview.asked.archived.title", { sender });
};

export function SenderQuestion({
  state,
  t,
}: {
  readonly state: SenderQuestionState;
  readonly t: T;
}) {
  const { question, answer, busy } = state;
  const { domain: sender, emails: count, canUnsubscribe } = question;
  const offline = state.offline ? t("overview.ask.offline") : undefined;
  const problem = state.failed ? t("overview.ask.error") : offline;

  if (answer !== undefined) {
    const { batchId, emails, status } = answer;
    return (
      <>
        <MastheadSay
          pochi={<PochiPresence state={status === "failed" ? "idle" : "celebrate"} size="sm" />}
          lead={
            problem ??
            (status === "failed"
              ? t("overview.asked.failed.detail", { count: emails })
              : t("overview.asked.detail", { count: emails }))
          }
        >
          {answerTitle(status, sender, t)}
        </MastheadSay>
        {batchId !== undefined && emails > 0 && (
          <MastheadActs>
            <Button variant="secondary" disabled={busy} onClick={() => state.undo(batchId)}>
              {t("overview.asked.undo")}
            </Button>
          </MastheadActs>
        )}
      </>
    );
  }
  return (
    <>
      <MastheadSay
        pochi={<PochiPresence state="idle" size="sm" />}
        lead={
          problem ??
          (canUnsubscribe
            ? t("overview.ask.unsubscribe.detail", { count })
            : t("overview.ask.archive.detail", { count }))
        }
      >
        {canUnsubscribe
          ? t("overview.ask.unsubscribe.title", { sender })
          : t("overview.ask.archive.title", { sender })}
      </MastheadSay>
      <MastheadActs>
        <Button disabled={busy} onClick={state.press}>
          {canUnsubscribe
            ? t("overview.ask.unsubscribe.action", { count })
            : t("overview.ask.archive.action", { count })}
        </Button>
        <Button variant="ghost" disabled={busy} onClick={state.keep}>
          {t("overview.ask.keep")}
        </Button>
      </MastheadActs>
    </>
  );
}
