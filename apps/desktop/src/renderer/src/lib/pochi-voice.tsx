import { MastheadSay } from "@pochimail/ui/components/masthead";
import { PochiPresence, type PochiState } from "@pochimail/ui/components/pochi-presence";
import type { ComponentProps, ReactNode } from "react";

/** Pochi's sentence in a masthead, announced when it changes. */
export function PochiVoice({
  pose,
  lead,
  children,
  ...props
}: Omit<ComponentProps<"div">, "children"> & {
  readonly pose: Exclude<PochiState, "lookToward">;
  readonly lead?: ReactNode;
  readonly children: ReactNode;
}) {
  return (
    <div aria-live="polite" {...props}>
      <MastheadSay size="sm" pochi={<PochiPresence state={pose} size="sm" />} lead={lead}>
        {children}
      </MastheadSay>
    </div>
  );
}
