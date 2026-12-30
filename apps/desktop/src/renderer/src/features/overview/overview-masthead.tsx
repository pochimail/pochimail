import { Button } from "@pochimail/ui/components/button";
import {
  Masthead,
  MastheadActs,
  MastheadSay,
  MastheadTitle,
} from "@pochimail/ui/components/masthead";
import { PochiPresence } from "@pochimail/ui/components/pochi-presence";
import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";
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
  view,
  question,
  followed,
  onAct,
  t,
}: {
  readonly view: MastheadView | undefined;
  readonly question: ReturnType<typeof useSenderQuestion> | undefined;
  readonly followed: Followed | undefined;
  readonly onAct: (action: MastheadAction) => void;
  readonly t: T;
}) {
  const calm = view?.kind === "today" && pochiOf(view) !== "thinking";
  const late =
    calm && question?.state?.answer === undefined
      ? followed?.senders.find((sender) => sender.justStarted)
      : undefined;
  const asking = calm && late === undefined ? question?.state : undefined;
  const acted = question?.result !== undefined || followed?.stopped === true;
  const focus = focusAfter(acted && !question?.busy && !followed?.busy);
  const copy =
    view && asking === undefined && late === undefined ? mastheadCopy(view, t) : undefined;
  const action = copy?.action;
  return (
    <Masthead universe="overview">
      <MastheadTitle>{t("overview.title")}</MastheadTitle>
      <SenderResult result={question?.result} t={t} />
      {followed !== undefined && late !== undefined && (
        <StillWrites
          sender={late}
          busy={followed.busy}
          onStop={() => followed.stop(late)}
          focus={focus}
          t={t}
        />
      )}
      {asking !== undefined && <SenderQuestion state={asking} focus={focus} t={t} />}
      {view !== undefined && copy !== undefined && (
        <>
          <MastheadSay
            pochi={<PochiPresence state={pochiOf(view)} size="sm" />}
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
