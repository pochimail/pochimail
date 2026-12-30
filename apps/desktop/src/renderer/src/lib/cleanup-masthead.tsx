import { Masthead, MastheadHeader, MastheadSay } from "@pochimail/ui/components/masthead";
import { PochiPresence } from "@pochimail/ui/components/pochi-presence";
import type { ReactNode } from "react";
import type { PochiWords } from "./reading-copy.ts";

export function CleanupMasthead({
  words,
  children,
}: {
  readonly words?: PochiWords | undefined;
  readonly children: ReactNode;
}) {
  return (
    <Masthead universe="cleanup">
      <MastheadHeader>{children}</MastheadHeader>
      {words !== undefined && (
        <div aria-live="polite">
          <MastheadSay
            size="sm"
            pochi={<PochiPresence state={words.pose} size="sm" />}
            lead={words.detail}
          >
            {words.title}
          </MastheadSay>
        </div>
      )}
    </Masthead>
  );
}
