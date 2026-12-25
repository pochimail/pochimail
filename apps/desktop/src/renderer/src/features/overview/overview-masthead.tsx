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

export function OverviewMasthead({
  view,
  onAct,
  t,
}: {
  readonly view: MastheadView | undefined;
  readonly onAct: (action: MastheadAction) => void;
  readonly t: T;
}) {
  const copy = view && mastheadCopy(view, t);
  const action = copy?.action;
  return (
    <Masthead u="overview">
      <MastheadTitle>{t("overview.title")}</MastheadTitle>
      {view !== undefined && copy !== undefined && (
        <>
          <MastheadSay pochi={<PochiPresence state={pochiOf(view)} size="sm" />} lead={copy.detail}>
            {copy.title}
          </MastheadSay>
          {action !== undefined && (
            <MastheadActs>
              <Button onClick={() => onAct(action)}>{action.label}</Button>
              {copy.note !== undefined && (
                <p className="m-0 min-w-0 text-ui break-words text-muted-foreground">{copy.note}</p>
              )}
            </MastheadActs>
          )}
        </>
      )}
    </Masthead>
  );
}
