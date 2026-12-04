import { Button, type ButtonProps } from "@pochimail/ui/components/button";
import { PochiPresence, type PochiState } from "@pochimail/ui/components/pochi-presence";
import { cn } from "@pochimail/ui/lib/utils";
import type * as React from "react";

type ScanStatus = "idle" | "scanning" | "paused" | "done" | "offline" | "error";

type ScanStatusLineProps = Omit<React.ComponentProps<"div">, "children" | "role"> & {
  status: ScanStatus;
  /** The percentage already formatted, e.g. "42%", while scanning when the total is known. Shown, never announced (ScanProgress announces milestones). */
  percent?: React.ReactNode;
  /** The one action that fits the state: a ScanStatusAction (Scan now, Pause, Resume, Retry). Offline has none. */
  action?: React.ReactNode;
  /** The status in a few plain words. It changes only when the status does, so it is announced politely. */
  children: React.ReactNode;
};

const presenceOf: Record<ScanStatus, Exclude<PochiState, "lookToward">> = {
  idle: "idle",
  scanning: "thinking",
  paused: "sleepy",
  done: "celebrate",
  offline: "sleepy",
  error: "idle",
};

/** The quiet scan status at the foot of the sidebar: one row, a rule above, no colored block. Pochi's state, the status, the action; a long status wraps the action to the next line. */
function ScanStatusLine({
  status,
  percent,
  action,
  children,
  className,
  ...props
}: ScanStatusLineProps) {
  return (
    <div
      data-slot="scan-status-line"
      data-status={status}
      className={cn(
        "flex flex-wrap items-center gap-x-2.5 gap-y-1 border-t border-border px-2.5 pt-2.5 pb-1 text-caption",
        className,
      )}
      {...props}
    >
      <PochiPresence state={presenceOf[status]} size="mini" className="shrink-0" />
      <span
        className={cn(
          "min-w-24 flex-1 break-words",
          status === "error" ? "text-foreground" : "text-muted-foreground",
        )}
      >
        <span role="status" aria-live="polite">
          {children}
        </span>
        {status === "scanning" && percent ? (
          <span aria-hidden="true" className="ml-1.5 tabular-nums">
            {percent}
          </span>
        ) : null}
      </span>
      {action ? <span className="ml-auto">{action}</span> : null}
    </div>
  );
}

type ScanStatusActionProps = ButtonProps & {
  /** The keyboard shortcut, shown as a hint, e.g. "⌘R". */
  shortcut?: string;
};

/** A quiet text button for the status line, with the shortcut as a hint. */
function ScanStatusAction({ shortcut, children, className, ...props }: ScanStatusActionProps) {
  return (
    <Button
      variant="ghost"
      size="sm"
      data-slot="scan-status-action"
      className={cn("shrink-0 px-2 text-caption", className)}
      {...props}
    >
      {children}
      {shortcut ? (
        <kbd className="rounded-sm border border-ink-3 px-1 font-sans text-overline font-medium text-muted-foreground forced-colors:border-[CanvasText]">
          {shortcut}
        </kbd>
      ) : null}
    </Button>
  );
}

export { ScanStatusAction, type ScanStatusActionProps, ScanStatusLine, type ScanStatusLineProps };
