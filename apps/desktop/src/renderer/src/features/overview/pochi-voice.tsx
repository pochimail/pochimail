import { PochiPresence } from "@pochimail/ui/components/pochi-presence";
import { cn } from "@pochimail/ui/lib/utils";
import type * as React from "react";
import type { PochiMood } from "./plan-view.ts";

/** Pochi in the page header, with the one thing he says as its children: `PochiVoiceFrom`, `PochiVoiceTitle`, `PochiVoiceDetail`. */
export function PochiVoice({
  state,
  children,
}: {
  readonly state: PochiMood;
  readonly children: React.ReactNode;
}) {
  return (
    <div data-slot="pochi-voice" className="flex items-start gap-4 @tablet:gap-6">
      <PochiPresence state={state} size="sm" className="mt-1 shrink-0 @tablet:w-20" />
      <div className="flex min-w-0 flex-1 flex-col gap-1">{children}</div>
    </div>
  );
}

export function PochiVoiceFrom({ className, ...props }: React.ComponentProps<"p">) {
  return (
    <p
      className={cn(
        "m-0 text-overline font-semibold tracking-overline text-muted-foreground uppercase",
        className,
      )}
      {...props}
    />
  );
}

export function PochiVoiceTitle({ className, ...props }: React.ComponentProps<"p">) {
  return (
    <p
      className={cn(
        "m-0 font-display text-title-sm leading-heading font-title tracking-title text-balance [word-break:auto-phrase] @tablet:text-title",
        className,
      )}
      {...props}
    />
  );
}

export function PochiVoiceDetail({ className, ...props }: React.ComponentProps<"p">) {
  return <p className={cn("m-0 text-body text-muted-foreground", className)} {...props} />;
}
