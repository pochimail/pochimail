import { Masthead, MastheadSay, MastheadTitle } from "@pochimail/ui/components/masthead";
import { PochiPresence, type PochiState } from "@pochimail/ui/components/pochi-presence";
import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { cn } from "@pochimail/ui/lib/utils";
import { type ReactNode, useId } from "react";

export function GateMasthead({
  back,
  title,
  step,
  pose,
  says,
  size = "gate",
  children,
}: {
  readonly back?: ReactNode;
  readonly title: string;
  readonly step: ReactNode;
  readonly pose: Exclude<PochiState, "lookToward">;
  readonly says: ReactNode;
  readonly size?: "gate" | "gateShort";
  readonly children?: ReactNode;
}) {
  return (
    <Masthead u="setup" size={size}>
      {back}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 [@media(max-height:620px)]:max-w-[calc(100cqw-16rem)]">
        <MastheadTitle>{title}</MastheadTitle>
        {step}
      </div>
      <div role="status" aria-live="polite">
        <MastheadSay
          size="sm"
          pochi={
            <PochiPresence
              state={pose}
              size="md"
              className="w-21 @min-tablet/masthead:[@media(min-height:820px)]:w-32 [&_[data-slot=pochi]]:w-full"
            />
          }
        >
          {says}
        </MastheadSay>
      </div>
      {children}
    </Masthead>
  );
}

const STEPS = [1, 2] as const;

export function GateSteps({ current, t }: { readonly current: 1 | 2; readonly t: T }) {
  const progressId = useId();
  return (
    <div className="flex items-center gap-2">
      <ol aria-labelledby={progressId} className="m-0 flex list-none items-center gap-2 p-0">
        {STEPS.map((position) => (
          <li
            key={position}
            aria-current={position === current ? "step" : undefined}
            className={cn(
              "h-1 w-6 rounded-full transition-colors duration-(--duration-panel) ease-(--ease-out) motion-reduce:transition-none",
              position <= current ? "bg-foreground" : "bg-border",
            )}
          />
        ))}
      </ol>
      <p id={progressId} className="m-0 text-ui text-muted-foreground">
        {t("onboarding.progress", { current, total: STEPS.length })}
      </p>
    </div>
  );
}

export function GateActs({ children }: { readonly children: ReactNode }) {
  return (
    <div className="mt-4 flex flex-col items-start gap-2 pl-25.5 @min-tablet/masthead:[@media(min-height:820px)]:pl-36.5">
      {children}
    </div>
  );
}
