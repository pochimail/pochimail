import {
  Masthead,
  MastheadActs,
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
  lead,
  children,
}: {
  readonly title: string;
  readonly note: string | undefined;
  readonly pose: Pochi["state"];
  readonly says: string;
  readonly lead?: string | undefined;
  readonly children?: ReactNode;
}) {
  return (
    <Masthead u="documents">
      <MastheadTitle sub={note}>{title}</MastheadTitle>
      <div role="status" aria-live="polite">
        <MastheadSay size="sm" lead={lead} pochi={<PochiPresence state={pose} size="sm" />}>
          {says}
        </MastheadSay>
      </div>
      {children !== undefined && <MastheadActs>{children}</MastheadActs>}
    </Masthead>
  );
}
