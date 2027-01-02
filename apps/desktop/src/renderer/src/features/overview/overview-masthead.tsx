import { Button } from "@pochimail/ui/components/button";
import {
  Masthead,
  MastheadActs,
  MastheadSay,
  MastheadTitle,
} from "@pochimail/ui/components/masthead";
import { PochiPresence } from "@pochimail/ui/components/pochi-presence";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import type { PageState } from "#renderer/lib/page-state.ts";
import { PageSay } from "#renderer/lib/pochi-voice.tsx";
import type { Followed } from "#renderer/lib/use-followed-senders.ts";
import { type MastheadAction, type MastheadView, mastheadCopy, pochiOf } from "./masthead-view.ts";
import {
  focusAfter,
  SenderQuestion,
  SenderResult,
  type useSenderQuestion,
} from "./sender-question.tsx";
import { StillWrites } from "./still-writes.tsx";

export function OverviewMasthead({
  state,
  view,
  question,
  followed,
  onAct,
}: {
  /** What is in the way of the day's sentence: a failure, loading, an interruption. */
  readonly state: PageState | undefined;
  readonly view: MastheadView | undefined;
  readonly question: ReturnType<typeof useSenderQuestion> | undefined;
  readonly followed: Followed | undefined;
  readonly onAct: (action: MastheadAction) => void;
}) {
  const t = useT();
  const shown = state === undefined ? view : undefined;
  const calm = shown?.kind === "today" && pochiOf(shown) !== "thinking";
  const late =
    calm && question?.state?.answer === undefined
      ? followed?.senders.find((sender) => sender.justStarted)
      : undefined;
  const asking = calm && late === undefined ? question?.state : undefined;
  const acted = question?.result !== undefined || followed?.stopped === true;
  const focus = focusAfter(acted && !question?.busy && !followed?.busy);
  const copy =
    shown && asking === undefined && late === undefined ? mastheadCopy(shown, t) : undefined;
  const action = copy?.action;
  return (
    <Masthead universe="overview">
      <MastheadTitle>{t("overview.title")}</MastheadTitle>
      <SenderResult result={question?.result} />
      {followed !== undefined && late !== undefined && (
        <StillWrites
          sender={late}
          busy={followed.busy}
          onStop={() => followed.stop(late)}
          focus={focus}
        />
      )}
      {asking !== undefined && <SenderQuestion state={asking} focus={focus} />}
      {state !== undefined && <PageSay state={state} />}
      {shown !== undefined && copy !== undefined && (
        <>
          <MastheadSay
            pochi={<PochiPresence state={pochiOf(shown)} size="sm" />}
            lead={copy.detail}
            {...focus}
          >
            {copy.title}
          </MastheadSay>
          {action !== undefined && (
            <MastheadActs>
              <Button onClick={() => onAct(action)}>{action.label}</Button>
            </MastheadActs>
          )}
        </>
      )}
    </Masthead>
  );
}
