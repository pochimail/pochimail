import { FREE_MAIL_HOSTS } from "@pochimail/kernel/free-mail";
import { Button } from "@pochimail/ui/components/button";
import {
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@pochimail/ui/components/dialog";
import { MastheadActs, MastheadSay } from "@pochimail/ui/components/masthead";
import { PochiPresence } from "@pochimail/ui/components/pochi-presence";
import { type T, useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { ConfirmAction, ConfirmCancel, ConfirmDialog } from "#renderer/lib/confirm-dialog.tsx";
import { logFailure } from "#renderer/lib/log-failure.ts";
import { queryKeys, queryRoots } from "#renderer/lib/query/keys.ts";
import { scopeInput } from "#renderer/lib/query/overview-queries.ts";
import { useSenderNames } from "#renderer/lib/use-sender-names.ts";
import { useWorkerClient } from "#renderer/lib/worker-context.tsx";
import type { OutputOf } from "#shared/ipc/contract.ts";

type Question = NonNullable<OutputOf<"overview.ask">>;
type Answer = OutputOf<"cleanup.acceptSender">;
type Undone = OutputOf<"cleanup.undo">;
export type Result =
  | ({ readonly kind: "answered"; readonly sender: string } & Answer)
  | ({ readonly kind: "undone"; readonly unsubscribed: boolean } & Undone)
  | { readonly kind: "kept"; readonly sender: string }
  | { readonly kind: "offline" }
  | { readonly kind: "error" };

function usePersonNamed(question: Question | undefined): Question | undefined {
  const person = question && FREE_MAIL_HOSTS.has(question.domain) ? question : undefined;
  const { nameOf, settled } = useSenderNames(person ? [person] : []);
  if (person === undefined) return question;
  if (!settled) return undefined;
  return { ...person, domain: nameOf(person.accountId, person.messageId) ?? person.domain };
}

export function useSenderQuestion(accountId: string | undefined) {
  const client = useWorkerClient();
  const queryClient = useQueryClient();
  const asked = useQuery({
    queryKey: queryKeys.overviewAsk(accountId),
    queryFn: () => client.call("overview.ask", scopeInput(accountId)),
  });
  const next = usePersonNamed(asked.data ?? undefined);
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
    mutationFn: ({ batchId }: { batchId: string; unsubscribed: boolean }) =>
      client.call("cleanup.undo", { batchId }),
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
  const failed = press.isError || keep.isError || undo.isError;
  const busy = press.isPending || keep.isPending || undo.isPending;
  const result = (): Result | undefined => {
    if (failed) return { kind: "error" };
    if (done) return { kind: "answered", sender: pressed.domain, ...answer };
    if (answer?.status === "offline") return { kind: "offline" };
    if (keep.isSuccess) return { kind: "kept", sender: keep.variables.domain };
    if (undo.isSuccess) return { kind: "undone", ...undo.data, ...undo.variables };
    return undefined;
  };
  const question = done ? pressed : next;
  return {
    result: result(),
    busy,
    state:
      question === undefined
        ? undefined
        : {
            question,
            answer: done ? answer : undefined,
            offline: answer?.status === "offline",
            failed,
            busy,
            press: () => {
              keep.reset();
              undo.reset();
              press.mutate(question);
            },
            keep: () => {
              press.reset();
              undo.reset();
              keep.mutate(question);
            },
            undo: (batchId: string) => {
              keep.reset();
              undo.mutate({ batchId, unsubscribed: answer?.status === "unsubscribed" });
            },
          },
  };
}

export type SenderQuestionState = NonNullable<ReturnType<typeof useSenderQuestion>["state"]>;

const answerTitle = (status: Answer["status"], sender: string, t: T): string => {
  if (status === "unsubscribed") return t("overview.asked.unsubscribed.title", { sender });
  return status === "failed"
    ? t("overview.asked.failed.title", { sender })
    : t("overview.asked.archived.title", { sender });
};

const answerDetail = ({ status, emails, waiting }: Answer, t: T): string => {
  if (waiting !== undefined) return t("section.done.waiting", { count: waiting });
  return status === "failed"
    ? t("overview.asked.failed.detail", { count: emails })
    : t("overview.asked.detail", { count: emails });
};

const undoneSentence = (undone: Extract<Result, { kind: "undone" }>, t: T): string => {
  const { emailsUndone: count, emailsRemaining: rest, unsubscribed } = undone;
  if (rest > 0)
    return count > 0 ? t("activity.undoPartial", { count, rest }) : t("activity.undoFailed");
  return unsubscribed
    ? t("activity.putBack.unsubscribed", { count })
    : t("activity.putBack", { count });
};

const spoken = (result: Result, t: T): string => {
  switch (result.kind) {
    case "answered":
      return `${answerTitle(result.status, result.sender, t)}. ${answerDetail(result, t)}`;
    case "undone":
      return undoneSentence(result, t);
    case "kept":
      return t("overview.asked.kept", { sender: result.sender });
    case "offline":
      return t("overview.ask.offline");
    case "error":
      return t("overview.ask.error");
  }
};

export function SenderResult({ result }: { readonly result: Result | undefined }) {
  const t = useT();
  return (
    <p role="status" className="sr-only">
      {result && spoken(result, t)}
    </p>
  );
}

const takeFocusBack = (sentence: HTMLElement | null) => {
  const at = document.activeElement;
  if (at === document.body || sentence?.parentElement?.contains(at)) sentence?.focus();
};

export const focusAfter = (settled: boolean) =>
  settled
    ? {
        ref: takeFocusBack,
        tabIndex: -1,
        className: "rounded-bar outline-none focus-visible:ring-2 focus-visible:ring-ring",
      }
    : {};

export function SenderQuestion({
  state,
  focus,
}: {
  readonly state: SenderQuestionState;
  readonly focus: ReturnType<typeof focusAfter>;
}) {
  const t = useT();
  const { question, answer, busy } = state;
  const { domain: sender, emails: count, canUnsubscribe } = question;
  const offline = state.offline ? t("overview.ask.offline") : undefined;
  const problem = state.failed ? t("overview.ask.error") : offline;
  // Held by sender: the dialog never carries over to the next question.
  const [confirming, setConfirming] = useState<string>();

  if (answer !== undefined) {
    const { batchId, emails, status } = answer;
    return (
      <>
        <MastheadSay
          pochi={<PochiPresence state={status === "failed" ? "idle" : "celebrate"} size="sm" />}
          lead={problem ?? answerDetail(answer, t)}
          {...focus}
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
      <MastheadSay pochi={<PochiPresence state="idle" size="sm" />} lead={problem} {...focus}>
        {t("overview.ask.fact", { sender, count })}
      </MastheadSay>
      <MastheadActs>
        <Button
          disabled={busy}
          onClick={canUnsubscribe ? () => setConfirming(question.senderHash) : state.press}
        >
          {canUnsubscribe
            ? `${t("section.act.unsubscribe", { count })}…`
            : t("overview.ask.archive.action", { count })}
        </Button>
        <Button variant="ghost" disabled={busy} onClick={state.keep}>
          {t("overview.ask.keep")}
        </Button>
      </MastheadActs>
      {canUnsubscribe && confirming === question.senderHash && (
        <ConfirmDialog onDismiss={() => setConfirming(undefined)}>
          <DialogHeader>
            <DialogTitle>{t("overview.ask.unsubscribe.title", { sender })}</DialogTitle>
            <DialogDescription>{t("overview.ask.unsubscribe.detail", { count })}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <ConfirmCancel onClick={() => setConfirming(undefined)}>
              {t("review.confirm.cancel")}
            </ConfirmCancel>
            <ConfirmAction
              onClick={() => {
                setConfirming(undefined);
                state.press();
              }}
            >
              {t("overview.ask.unsubscribe.action", { count })}
            </ConfirmAction>
          </DialogFooter>
        </ConfirmDialog>
      )}
    </>
  );
}
