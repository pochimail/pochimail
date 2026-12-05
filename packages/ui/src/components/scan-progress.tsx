import { useMotionEnabled } from "@pochimail/ui/hooks/use-motion";
import { MOTION, transition } from "@pochimail/ui/lib/motion";
import { cn } from "@pochimail/ui/lib/utils";
import * as React from "react";

type ScanProgressProps = Omit<React.ComponentProps<"div">, "children" | "role"> & {
  /** 0 to 100 when the total is known. Leave it out while it is not. */
  value?: number | undefined;
  /** Names the bar. It is also announced politely, but only at the start, at 25%, 50%, 75% and at 100%: unmount the bar when the scan ends without a total. */
  children: React.ReactNode;
};

const MILESTONE_STEP = 25;

const clamp = (value: number) => Math.min(100, Math.max(0, Number.isFinite(value) ? value : 0));

/** 0 at the start, 1 to 3 at each quarter, 4 at the end: the announcement changes only when this does. */
const milestoneOf = (value: number | undefined) =>
  value === undefined ? 0 : Math.floor(clamp(value) / MILESTONE_STEP);

/**
 * The hairline under the sidebar's scan status line, the only scan bar on screen. Determinate when the total is known, a calm glide when it is not, a dashed
 * static line with Animations off or reduced motion. The line is made of borders, so forced colors keep it.
 */
function ScanProgress({ value, children, className, ...props }: ScanProgressProps) {
  const nameId = React.useId();
  const motion = useMotionEnabled();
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
        className="relative h-0.5 w-full overflow-hidden"
      >
        <div className="absolute inset-0 border-t-2 border-ink-5 forced-colors:border-[GrayText]" />
        {known ? (
          <div
            data-slot="scan-progress-fill"
            className="absolute inset-y-0 left-0 border-t-2 border-ink-1 forced-colors:border-[Highlight]"
            style={{
              width: `${clamp(value)}%`,
              ...(motion
                ? { transition: transition({ property: "width", ms: MOTION.progressMs }) }
                : {}),
            }}
          />
        ) : (
          <div
            data-slot="scan-progress-wait"
            className={cn(
              "absolute inset-y-0 left-0 border-t-2 forced-colors:border-[Highlight]",
              motion
                ? "w-1/4 animate-scan-glide border-ink-1"
                : "w-full border-dashed border-ink-3",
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

/**
 * The same line while the scan is paused: one flat, still, mid-grey line. It moves for nothing and is
 * unlike the running bar (dark fill, or a glide) and the dashed wait, so a pause reads as a pause. It is a progressbar
 * that keeps the value, named by its words.
 */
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
        className="h-0.5 w-full border-t-2 border-ink-3 forced-colors:border-[GrayText]"
      />
      <span role="status" aria-live="polite" className="sr-only">
        {children}
      </span>
    </div>
  );
}

export { ScanProgress, ScanProgressPaused, type ScanProgressProps };
