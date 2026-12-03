import { PochiPresence, type PochiState } from "@pochimail/ui/components/pochi-presence";
import { useMotionEnabled } from "@pochimail/ui/hooks/use-motion";
import { MOTION, transition } from "@pochimail/ui/lib/motion";
import { cn } from "@pochimail/ui/lib/utils";
import * as React from "react";

type ScanStatus = "idle" | "scanning" | "done" | "offline" | "error";

type ScanStatusLineProps = Omit<React.ComponentProps<"div">, "children" | "role" | "aria-live"> & {
  status: ScanStatus;
  /** 0 to 100 while scanning, when the total is known. Without it, a scan shows no line. */
  progress?: number;
  /** One icon button (check now, pause): the caller owns its label and handler. */
  action?: React.ReactNode;
  /** The status, as one short sentence. It stays mounted and changes, so it is announced. */
  children: React.ReactNode;
};

const presenceOf: Record<ScanStatus, Exclude<PochiState, "lookToward">> = {
  idle: "idle",
  scanning: "thinking",
  done: "celebrate",
  offline: "sleepy",
  error: "idle",
};

/** The quiet scan status at the foot of the sidebar: Pochi, one line of text, an optional action, and a thin line while a scan has a known total. */
function ScanStatusLine({
  status,
  progress,
  action,
  children,
  className,
  ...props
}: ScanStatusLineProps) {
  const textId = React.useId();
  const motion = useMotionEnabled();
  const showLine = status === "scanning" && progress !== undefined;

  return (
    <div
      data-slot="scan-status-line"
      data-status={status}
      role="status"
      aria-live="polite"
      className={cn(
        "flex flex-col gap-1.5 border-t border-border px-2.5 pt-2.5 pb-1 text-caption",
        className,
      )}
      {...props}
    >
      <div className="flex items-center gap-2.5">
        <PochiPresence state={presenceOf[status]} size="mini" />
        <span
          id={textId}
          className={cn(
            "min-w-0 flex-1 break-words",
            status === "error" ? "text-foreground" : "text-muted-foreground",
          )}
        >
          {children}
        </span>
        {action}
      </div>
      {showLine ? (
        <div
          role="progressbar"
          aria-labelledby={textId}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={progress}
          className="h-0.75 overflow-hidden rounded-full bg-ink-5"
        >
          <div
            data-slot="scan-status-fill"
            className="h-full rounded-full bg-ink-1"
            style={{
              width: `${progress}%`,
              ...(motion
                ? { transition: transition({ property: "width", ms: MOTION.progressMs }) }
                : {}),
            }}
          />
        </div>
      ) : null}
    </div>
  );
}

export { ScanStatusLine, type ScanStatusLineProps };
