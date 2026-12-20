import { Masthead, MastheadSay, MastheadTitle } from "@pochimail/ui/components/masthead";
import { PochiPresence } from "@pochimail/ui/components/pochi-presence";
import type { ReactNode } from "react";
import type { Pochi } from "./documents-view.ts";

export function DocumentsMasthead({
  title,
  note,
  pose,
  says,
  children,
}: {
  readonly title: string;
  readonly note: string | undefined;
  readonly pose: Pochi["state"];
  readonly says: string;
  readonly children?: ReactNode;
}) {
  return (
    <Masthead u="documents">
      <MastheadTitle>{title}</MastheadTitle>
      {note !== undefined && (
        <p className="m-0 mt-1 text-ui break-words text-muted-foreground">{note}</p>
      )}
      <div role="status" aria-live="polite">
        <MastheadSay pochi={<PochiPresence state={pose} size="sm" />}>{says}</MastheadSay>
      </div>
      {children !== undefined && (
        <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2">{children}</div>
      )}
    </Masthead>
  );
}
