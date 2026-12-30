import {
  Masthead,
  MastheadActs,
  MastheadDescription,
  MastheadHeader,
  MastheadSay,
  MastheadTitle,
} from "@pochimail/ui/components/masthead";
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
    <Masthead universe="documents">
      <MastheadHeader>
        <MastheadTitle>{title}</MastheadTitle>
        {note !== undefined && <MastheadDescription>{note}</MastheadDescription>}
      </MastheadHeader>
      <div role="status" aria-live="polite">
        <MastheadSay size="sm" pochi={<PochiPresence state={pose} size="sm" />}>
          {says}
        </MastheadSay>
      </div>
      {children !== undefined && <MastheadActs>{children}</MastheadActs>}
    </Masthead>
  );
}
