import { Button } from "@pochimail/ui/components/button";
import {
  Masthead,
  MastheadActs,
  MastheadSay,
  MastheadTitle,
} from "@pochimail/ui/components/masthead";
import { PochiPresence } from "@pochimail/ui/components/pochi-presence";
import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { type MastheadAction, type MastheadView, mastheadCopy, pochiOf } from "./masthead-view.ts";
import {
  focusAfter,
  SenderQuestion,
  SenderResult,
  type useSenderQuestion,
} from "./sender-question.tsx";

export function OverviewMasthead({
  view,
  question,
  onAct,
  t,
}: {
  readonly view: MastheadView | undefined;
  readonly question: ReturnType<typeof useSenderQuestion> | undefined;
  readonly onAct: (action: MastheadAction) => void;
  readonly t: T;
}) {
  const asking =
    view?.kind === "today" && pochiOf(view) !== "thinking" ? question?.state : undefined;
  const focus = question ? focusAfter(question) : {};
  const copy = view && asking === undefined ? mastheadCopy(view, t) : undefined;
  const action = copy?.action;
  return (
    <Masthead u="overview">
      <MastheadTitle>{t("overview.title")}</MastheadTitle>
      <SenderResult result={question?.result} t={t} />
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
