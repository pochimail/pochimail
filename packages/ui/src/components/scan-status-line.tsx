import { Button, type ButtonProps } from "@pochimail/ui/components/button";
import { PochiPresence, type PochiState } from "@pochimail/ui/components/pochi-presence";
import { cn } from "@pochimail/ui/lib/utils";
import type * as React from "react";

type ScanStatus = "idle" | "scanning" | "paused" | "done" | "offline" | "error";

type ScanStatusLineProps = Omit<React.ComponentProps<"div">, "children" | "role"> & {
  status: ScanStatus;
  /** The emails read, already formatted, e.g. "2,016 of 4,800", while a scan runs or is paused. Shown, never announced (the progress bar announces milestones). */
  count?: React.ReactNode;
  /** The one action that fits the state: a ScanStatusAction (Check now, Pause, Resume, Retry, Check again). */
  action?: React.ReactNode;
  /** The scan's progress bar (ScanProgress or ScanProgressPaused) while a scan runs or is paused: the only one on screen. */
  progress?: React.ReactNode;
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

/**
 * The quiet scan status at the foot of the sidebar: a rule above, no colored block. Pochi's state, the status and the
 * count read, then the action (a full-width one wraps to its own row), then the progress bar. In the icon rail it keeps
 * Pochi, the action and the bar, and the status is read by assistive tech only.
 */
function ScanStatusLine({
  status,
  count,
  action,
  progress,
  children,
  className,
  ...props
}: ScanStatusLineProps) {
  return (
    <div
      data-slot="scan-status-line"
      data-status={status}
      className={cn(
        "flex flex-col gap-2 border-t border-border px-1.5 pt-2.5 pb-1 text-caption @max-desktop:px-0",
        className,
      )}
      {...props}
    >
      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-2 @max-desktop:flex-col">
        <PochiPresence state={presenceOf[status]} size="mini" className="shrink-0" />
        <span
          className={cn(
            "min-w-24 flex-1 break-words @max-desktop:sr-only @max-desktop:min-w-0",
            status === "idle" || status === "paused" || status === "offline"
              ? "text-muted-foreground"
              : "text-foreground",
          )}
        >
          <span role="status" aria-live="polite">
            {children}
          </span>
          {count ? (
            <span aria-hidden="true" className="ml-1 text-muted-foreground tabular-nums">
              {count}
            </span>
          ) : null}
        </span>
        {action}
      </div>
      {progress}
    </div>
  );
}

type ScanStatusActionProps = ButtonProps & {
  /** The keyboard shortcut, shown as a hint, e.g. "⌘R". */
  shortcut?: string | undefined;
};

/** A quiet button for the status line, with the shortcut as a hint; hidden in the icon rail. */
function ScanStatusAction({ shortcut, children, className, ...props }: ScanStatusActionProps) {
  return (
    <Button
      variant="ghost"
      size="sm"
      data-slot="scan-status-action"
      className={cn("ml-auto shrink-0 px-2 text-caption @max-desktop:ml-0", className)}
      {...props}
    >
      {children}
      {shortcut ? (
        <kbd className="@max-desktop:hidden rounded-sm border border-ink-3 px-1 font-sans text-overline font-medium text-muted-foreground forced-colors:border-[CanvasText]">
          {shortcut}
        </kbd>
      ) : null}
    </Button>
  );
}

export { ScanStatusAction, type ScanStatusActionProps, ScanStatusLine, type ScanStatusLineProps };
