import { Button } from "@pochimail/ui/components/button";
import { MastheadActs, MastheadSay } from "@pochimail/ui/components/masthead";
import { PochiPresence } from "@pochimail/ui/components/pochi-presence";
import type { ReactNode } from "react";
import type { PageState } from "./page-state.ts";
import type { PochiWords } from "./reading-copy.ts";

/** Pochi's sentence in a masthead, announced when it changes. */
export function PochiVoice({
  pose,
  title,
  detail,
}: {
  readonly pose: PochiWords["pose"];
  readonly title: ReactNode;
  readonly detail?: string | undefined;
}) {
  return (
    <div role="status" aria-live="polite">
      <MastheadSay pochi={<PochiPresence state={pose} size="sm" />} lead={detail}>
        {title}
      </MastheadSay>
    </div>
  );
}

export function PageSay({ state }: { readonly state: PageState }) {
  const { action, ...words } = state;
  return (
    <>
      <PochiVoice {...words} />
      {action !== undefined && (
        <MastheadActs>
          <Button disabled={action.disabled} onClick={action.run}>
            {action.label}
          </Button>
        </MastheadActs>
      )}
    </>
  );
}
