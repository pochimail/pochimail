import { Button, type ButtonProps } from "@pochimail/ui/components/button";
import { PochiPresence, type PochiState } from "@pochimail/ui/components/pochi-presence";
import { cn } from "@pochimail/ui/lib/utils";
import type * as React from "react";

type ScanStatus = "idle" | "scanning" | "paused" | "done" | "offline" | "error";

type ScanStatusLineProps = Omit<React.ComponentProps<"div">, "children" | "role"> & {
  status: ScanStatus;
  count?: React.ReactNode;
  action?: React.ReactNode;
  progress?: React.ReactNode;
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
  shortcut?: string | undefined;
};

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
