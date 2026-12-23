import { useLoopsEnabled, useMotionEnabled } from "@pochimail/ui/hooks/use-motion";
import { MOTION, transition } from "@pochimail/ui/lib/motion";
import { cn } from "@pochimail/ui/lib/utils";
import * as React from "react";

type ScanProgressProps = Omit<React.ComponentProps<"div">, "children" | "role"> & {
  value?: number | undefined;
  children: React.ReactNode;
};

const MILESTONE_STEP = 25;

const clamp = (value: number) => Math.min(100, Math.max(0, Number.isFinite(value) ? value : 0));

const milestoneOf = (value: number | undefined) =>
  value === undefined ? 0 : Math.floor(clamp(value) / MILESTONE_STEP);

function ScanProgress({ value, children, className, ...props }: ScanProgressProps) {
  const nameId = React.useId();
  const motion = useMotionEnabled();
  const loops = useLoopsEnabled();
  const known = value !== undefined;
  const milestone = milestoneOf(value);
  const [announced, setAnnounced] = React.useState({ milestone, text: children });
  if (announced.milestone !== milestone) setAnnounced({ milestone, text: children });

  return (
    <div data-slot="scan-progress" className={cn("relative w-full", className)} {...props}>
      <span id={nameId} className="sr-only">
        {children}
      </span>
      <div
        role="progressbar"
        aria-labelledby={nameId}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={known ? Math.round(clamp(value)) : undefined}
        className="relative h-0.75 w-full overflow-hidden rounded-bar"
      >
        <div className="absolute inset-0 border-t-3 border-ink-5 forced-colors:border-[GrayText]" />
        {known ? (
          <div
            data-slot="scan-progress-fill"
            className="absolute inset-0 origin-left border-t-3 border-ink-1 forced-colors:border-[Highlight]"
            style={{
              transform: `scaleX(${clamp(value) / 100})`,
              ...(motion
                ? { transition: transition({ property: "transform", ms: MOTION.progressMs }) }
                : {}),
            }}
          />
        ) : (
          <div
            data-slot="scan-progress-wait"
            className={cn(
              "absolute inset-y-0 left-0 border-t-3 forced-colors:border-[Highlight]",
              loops ? "w-1/4 animate-scan-glide border-ink-1" : "w-full border-dashed border-ink-3",
            )}
          />
        )}
      </div>
      <span role="status" aria-live="polite" className="sr-only">
        {announced.text}
      </span>
    </div>
  );
}

function ScanProgressPaused({ value, children, className, ...props }: ScanProgressProps) {
  const nameId = React.useId();
  return (
    <div data-slot="scan-progress-paused" className={cn("relative w-full", className)} {...props}>
      <span id={nameId} className="sr-only">
        {children}
      </span>
      <div
        role="progressbar"
        aria-labelledby={nameId}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={value === undefined ? undefined : Math.round(clamp(value))}
        className="h-0.75 w-full rounded-bar border-t-3 border-ink-3 forced-colors:border-[GrayText]"
      />
      <span role="status" aria-live="polite" className="sr-only">
        {children}
      </span>
    </div>
  );
}

export { ScanProgress, ScanProgressPaused, type ScanProgressProps };
