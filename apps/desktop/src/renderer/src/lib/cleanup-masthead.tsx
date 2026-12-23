import { Masthead, MastheadSay, MastheadTitle } from "@pochimail/ui/components/masthead";
import { PochiPresence } from "@pochimail/ui/components/pochi-presence";
import type { ReactNode } from "react";
import type { PochiWords } from "./reading-copy.ts";

export function CleanupMasthead({
  title,
  note,
  words,
  aside,
}: {
  readonly title: string;
  readonly note?: string | undefined;
  readonly words?: PochiWords | undefined;
  readonly aside?: ReactNode;
}) {
  return (
    <Masthead u="cleanup">
      <MastheadTitle sub={note} aside={aside}>
        {title}
      </MastheadTitle>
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
