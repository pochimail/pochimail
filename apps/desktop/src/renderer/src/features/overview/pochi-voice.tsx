import { PochiPresence } from "@pochimail/ui/components/pochi-presence";
import type { PochiMood } from "./plan-view.ts";

/** Pochi in the page header with the one sentence he says: the number, then the reason. */
export function PochiVoice({
  state,
  from,
  title,
  detail,
}: {
  readonly state: PochiMood;
  readonly from: string;
  readonly title: string;
  readonly detail: string;
}) {
  return (
    <div data-slot="pochi-voice" className="flex items-start gap-4 @tablet:gap-6">
      <PochiPresence state={state} size="sm" className="mt-1 shrink-0 @tablet:w-20" />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <p className="m-0 text-overline font-semibold tracking-overline text-muted-foreground uppercase">
          {from}
        </p>
        <p className="m-0 font-display text-title-sm leading-heading font-title tracking-title text-balance [word-break:auto-phrase] @tablet:text-title">
          {title}
        </p>
        <p className="m-0 text-body text-muted-foreground">{detail}</p>
      </div>
    </div>
  );
}
