import { Button } from "@pochimail/ui/components/button";
import { PochiPeek, type PochiPeekLift } from "@pochimail/ui/components/pochi-peek";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { MOTION, transition } from "@pochimail/ui/lib/motion";
import { cn } from "@pochimail/ui/lib/utils";
import { PauseIcon, PlayIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { isMacDesktop } from "../../lib/platform.ts";
import { announcement, type DockActions, REVEAL, useParts, WIDE } from "./scan-dock-parts.tsx";
import { type ScanDockState, useScanDock } from "./use-scan-dock.ts";

/** The thin bar along the bottom edge of the pill; a steady stub that pulses while the total is unknown. */
function ProgressLine({
  phase,
  title,
  percent,
}: {
  phase: ScanDockState["phase"];
  title: string;
  percent: number | null;
}) {
  return (
    <span
      role="progressbar"
      aria-label={title}
      aria-valuemin={0}
      aria-valuemax={100}
      {...(percent === null ? {} : { "aria-valuenow": Math.round(percent) })}
      className={cn(
        "absolute inset-x-0 bottom-0 h-0.5 bg-primary",
        phase === "paused" && "opacity-40",
        phase === "running" && percent === null && "motion-safe:animate-pulse",
      )}
      style={{
        width: `${percent ?? 40}%`,
        transition: transition({ property: "width", ms: MOTION.progressMs }),
      }}
    />
  );
}

type Peek = { pose: "reading" | "happy"; lift: PochiPeekLift; bobbing: boolean };

/** What Pochi does at the Scan control: peeks in, rises on hover, reads while scanning, smiles for the whole done phase. */
const peekFor = (phase: ScanDockState["phase"], hovered: boolean): Peek => {
  if (phase === "done") return { pose: "happy", lift: "up", bobbing: false };
  if (phase === "running" || phase === "paused")
    return { pose: "reading", lift: "up", bobbing: phase === "running" };
  return { pose: "reading", lift: hovered ? "raised" : "rest", bobbing: false };
};

/** The dock as drawn for one state; the gallery shows every state through this. */
export function ScanDockView({
  state,
  now,
  canStart,
  actions,
}: {
  state: ScanDockState;
  now: number;
  canStart: boolean;
  actions: DockActions;
}) {
  const t = useT();
  const hint = isMacDesktop() ? "⌘R" : "Ctrl R";
  const p = useParts(state, now, canStart, actions, hint);
  const [hovered, setHovered] = useState(false);
  const peek = peekFor(state.phase, hovered);
  const running = state.phase === "running" || state.phase === "paused";
  const filled = state.phase === "idle" && p.main !== undefined;
  const pause =
    state.phase === "running" ? (
      <Button
        variant="ghost"
        size="icon"
        className={cn("size-7", REVEAL)}
        aria-label={t("scan.dock.pause")}
        title={t("scan.dock.pause")}
        onClick={actions.pause}
      >
        <PauseIcon aria-hidden="true" />
      </Button>
    ) : null;
  const resume =
    state.phase === "paused" ? (
      <Button
        variant="ghost"
        size="icon"
        className="size-7"
        aria-label={t("scan.dock.resume")}
        title={t("scan.dock.resume")}
        onClick={actions.resume}
      >
        <PlayIcon aria-hidden="true" />
      </Button>
    ) : null;
  const icon = (
    <span aria-hidden="true" className={cn("[&_svg]:size-4", p.error && "text-destructive")}>
      {p.icon}
    </span>
  );
  const titleNode = (
    <span
      data-slot="scan-dock-title"
      className={cn(
        "min-w-0 flex-1 truncate text-start text-body font-medium",
        WIDE,
        p.error && "text-destructive",
      )}
    >
      {p.title}
    </span>
  );
  const metaNode = (
    <span
      data-slot={running ? "scan-dock-count" : "scan-dock-meta"}
      className={cn(
        "min-h-4 truncate px-2.5 text-caption text-muted-foreground tabular-nums",
        WIDE,
      )}
    >
      {p.meta}
    </span>
  );
  const trailing = (
    <span className={cn("flex shrink-0 items-center gap-1", WIDE)}>
      {pause}
      {resume}
      {p.trailing}
    </span>
  );
  const faceClass =
    "flex min-w-0 flex-1 items-center gap-2 self-stretch rounded-md text-start outline-hidden focus-visible:ring-[3px] focus-visible:ring-ring/50 @max-desktop:justify-center";
  const face = (
    <>
      {icon}
      {titleNode}
    </>
  );
  return (
    <fieldset
      aria-label={t("scan.dock.label")}
      data-slot="scan-dock"
      className="group/dock relative m-0 min-w-0 border-0 p-0"
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={(event) => {
        if (!event.currentTarget.matches(":focus-within")) setHovered(false);
      }}
      onFocus={() => setHovered(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setHovered(false);
      }}
    >
      <PochiPeek pose={peek.pose} lift={peek.lift} bobbing={peek.bobbing} className={WIDE} />
      <p className="sr-only" aria-live="polite">
        {announcement(state, t)}
      </p>
      <div className="flex flex-col gap-1">
        <div
          role={p.error ? "alert" : undefined}
          className={cn(
            "relative flex h-10 items-center gap-2 overflow-hidden rounded-lg border px-2.5 transition-colors duration-(--duration-press) @max-desktop:justify-center @max-desktop:px-0",
            // Idle with a scan to start: the one filled control in the sidebar, so the main action is the first thing seen.
            filled
              ? "border-dock-border bg-dock text-primary hover:bg-dock-hover active:bg-dock-hover/70"
              : "border-border hover:bg-background/60",
            p.error && "border-destructive/40",
          )}
        >
          {p.main === undefined ? (
            <div className={faceClass} title={p.railLabel}>
              {face}
            </div>
          ) : (
            <button
              type="button"
              onClick={p.main}
              title={p.railLabel}
              aria-label={t("scan.dock.action")}
              className={faceClass}
            >
              {face}
            </button>
          )}
          {trailing}
          {running ? (
            <ProgressLine phase={state.phase} title={p.title} percent={p.percent} />
          ) : null}
        </div>
        {metaNode}
      </div>
    </fieldset>
  );
}

export function ScanDock({ accountIds }: { accountIds: readonly string[] }) {
  const dock = useScanDock(accountIds);
  const { canStart, start } = dock;
  const mac = isMacDesktop();

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== "r" || event.shiftKey || event.altKey) return;
      if (!(mac ? event.metaKey : event.ctrlKey)) return;
      event.preventDefault();
      if (canStart) start();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mac, canStart, start]);

  return <ScanDockView state={dock.state} now={dock.now} canStart={canStart} actions={dock} />;
}
