import { Masthead, MastheadHeader } from "@pochimail/ui/components/masthead";
import type { ReactNode } from "react";
import { PochiVoice } from "./pochi-voice.tsx";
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
        <PochiVoice pose={words.pose} lead={words.detail}>
          {words.title}
        </PochiVoice>
      )}
    </Masthead>
  );
}
