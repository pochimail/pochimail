import { Masthead, MastheadSay, MastheadTitle } from "@pochimail/ui/components/masthead";
import { PochiPresence } from "@pochimail/ui/components/pochi-presence";
import type { ReactNode } from "react";
import type { PochiWords } from "./reading-copy.ts";

export function CleanupMasthead({
  title,
  note,
  words,
  children,
}: {
  readonly title: string;
  readonly note?: string | undefined;
  readonly words?: PochiWords | undefined;
  readonly children?: ReactNode;
}) {
  return (
    <Masthead u="cleanup">
      <MastheadTitle>{title}</MastheadTitle>
      {note !== undefined && (
        <p className="m-0 mt-1 text-ui break-words text-muted-foreground">{note}</p>
      )}
      {words !== undefined && (
        <div aria-live="polite">
          <MastheadSay pochi={<PochiPresence state={words.pose} size="sm" />}>
            {words.title}
          </MastheadSay>
          {words.detail !== undefined && (
            <p className="m-0 mt-2 text-body break-words text-muted-foreground">{words.detail}</p>
          )}
        </div>
      )}
      {children}
    </Masthead>
  );
}

export const CLEANUP_BODY_CLASS = "flex min-w-0 flex-col gap-8 px-5 pt-6 pb-16 @tablet:px-10";
