import { Button } from "@pochimail/ui/components/button";
import { type T, useLocale, useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { MOTION, transition } from "@pochimail/ui/lib/motion";
import { cn } from "@pochimail/ui/lib/utils";
import { Link } from "@tanstack/react-router";
import { CheckIcon, PauseIcon, PlayIcon, ScanLineIcon, TriangleAlertIcon } from "lucide-react";
import { type ReactNode, useEffect, useState } from "react";
import { isMacDesktop } from "../../lib/platform.ts";
import { sinceLabel } from "../../lib/since-label.ts";
import { type ScanDockState, useScanDock } from "./use-scan-dock.ts";

/** Hides the wording in the icon rail (760–960px): the dock keeps its icon, ring and tooltip there. */
const WIDE = "@max-desktop:hidden";
const CARD =
  "flex flex-col gap-2 rounded-lg border border-border bg-background p-3 @max-desktop:items-center @max-desktop:border-0 @max-desktop:bg-transparent @max-desktop:p-0";

const progressText = (state: Extract<ScanDockState, { processed: number }>, t: T): string =>
  state.total === null
    ? t("scan.dock.progressNoTotal", { processed: state.processed })
    : t("scan.dock.progress", { processed: state.processed, total: state.total });

function Bar({
  state,
  label,
}: {
  state: Extract<ScanDockState, { processed: number }>;
  label: string;
}) {
  const known = state.total !== null;
  const pct = Math.round(Math.min(100, Math.max(0, state.percent)));
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={known ? pct : undefined}
      className={cn("h-1 w-full overflow-hidden rounded-full bg-muted", WIDE)}
    >
      <div
        className={cn(
          "h-full rounded-full bg-primary",
          state.phase === "paused" && "opacity-40",
          state.phase === "running" && "motion-safe:animate-pulse",
        )}
        style={{
          width: known ? `${pct}%` : "40%",
          transition: transition({ property: "width", ms: MOTION.progressMs }),
        }}
      />
    </div>
  );
}

/** One state of the dock: the container, one live line, the polite announcement kept apart from what is drawn. */
function Card({
  children,
  tone,
  ...props
}: {
  children: ReactNode;
  role?: "alert";
  tone?: "error";
}) {
  return (
    <div
      data-slot="scan-dock-card"
      className={cn(CARD, tone === "error" && "border-destructive/40 bg-destructive/10")}
      {...props}
    >
      {children}
    </div>
  );
}

function Active({
  state,
  t,
  actions,
}: {
  state: Extract<ScanDockState, { processed: number }>;
  t: T;
  actions: { pause: () => void; resume: () => void; stop: () => void };
}) {
  const paused = state.phase === "paused";
  const text = progressText(state, t);
  const title = paused ? t("scan.dock.paused", { progress: text }) : t("scan.dock.running");
  return (
    <Card>
      <div className="flex w-full items-center gap-2">
        <span
          data-slot="scan-dock-title"
          className={cn("min-w-0 flex-1 truncate text-ui font-medium", WIDE)}
        >
          {title}
        </span>
        <Button
          variant={paused ? "primary" : "secondary"}
          size="icon"
          title={`${title}${paused ? "" : ` · ${text}`}`}
          aria-label={paused ? t("scan.dock.resume") : t("scan.dock.pause")}
          onClick={paused ? actions.resume : actions.pause}
        >
          {paused ? <PlayIcon aria-hidden="true" /> : <PauseIcon aria-hidden="true" />}
        </Button>
      </div>
      <Bar state={state} label={title} />
      {paused ? (
        <Button variant="secondary" size="sm" className={WIDE} onClick={actions.stop}>
          {t("scan.dock.stop")}
        </Button>
      ) : (
        <span
          data-slot="scan-dock-count"
          className={cn("text-caption text-muted-foreground tabular-nums", WIDE)}
        >
          {text}
        </span>
      )}
    </Card>
  );
}

function Failed({
  reason,
  t,
  onRetry,
}: {
  reason: Extract<ScanDockState, { phase: "error" }>["reason"];
  t: T;
  onRetry: () => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Card role="alert" tone="error">
      <div className="flex items-center gap-2 text-ui font-medium text-destructive">
        <TriangleAlertIcon aria-hidden="true" className="size-4 shrink-0" />
        <span className={WIDE}>{t("scan.dock.failed")}</span>
      </div>
      {open ? (
        <p className={cn("m-0 text-caption text-muted-foreground", WIDE)}>
          {t(`scan.dock.reason.${reason}`)}
        </p>
      ) : null}
      <div className={cn("flex gap-1.5", WIDE)}>
        <Button size="sm" onClick={onRetry}>
          {t("scan.dock.retry")}
        </Button>
        <Button variant="ghost" size="sm" aria-expanded={open} onClick={() => setOpen(!open)}>
          {t("scan.dock.details")}
        </Button>
      </div>
    </Card>
  );
}

/** What a screen reader hears: the state, and progress only at 25% steps. */
const announcement = (state: ScanDockState, t: T): string => {
  switch (state.phase) {
    case "running":
      return `${t("scan.dock.running")} ${Math.floor(state.percent / 25) * 25}%`;
    case "paused":
      return t("scan.dock.paused", { progress: progressText(state, t) });
    case "done":
      return t("scan.dock.done", { count: state.sorted });
    case "error":
      return t("scan.dock.failed");
    case "idle":
      return "";
  }
};

const idleCaption = (state: ScanDockState, now: number, locale: string, t: T): string | null => {
  if (state.phase !== "idle") return null;
  if (state.lastAt !== null)
    return t("scan.dock.last", {
      when: sinceLabel(state.lastAt, now, locale, t),
      count: state.sorted,
    });
  if (state.sorted > 0) return t("scan.dock.sortedOnly", { count: state.sorted });
  return t("scan.dock.never");
};

type DockActions = { start: () => void; pause: () => void; resume: () => void; stop: () => void };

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
  const locale = useLocale();
  const caption = idleCaption(state, now, locale, t);
  const { start } = actions;
  return (
    <fieldset
      aria-label={t("scan.dock.label")}
      data-slot="scan-dock"
      className="m-0 flex min-w-0 flex-col gap-1.5 border-0 p-0"
    >
      <p className="sr-only" aria-live="polite">
        {announcement(state, t)}
      </p>
      {state.phase === "idle" ? (
        <>
          <Button
            className="w-full"
            disabled={!canStart}
            onClick={start}
            title={t("scan.dock.action")}
          >
            <ScanLineIcon aria-hidden="true" />
            <span className="@max-desktop:sr-only">{t("scan.dock.action")}</span>
          </Button>
          <p className={cn("m-0 text-caption text-muted-foreground", WIDE)}>{caption}</p>
        </>
      ) : null}
      {state.phase === "running" || state.phase === "paused" ? (
        <Active state={state} t={t} actions={actions} />
      ) : null}
      {state.phase === "done" ? (
        <Card>
          <div className="flex items-center gap-2 text-ui font-medium">
            <CheckIcon aria-hidden="true" className="size-4 shrink-0 animate-finding-in" />
            <span className={cn("min-w-0 flex-1", WIDE)}>
              {t("scan.dock.done", { count: state.sorted })}
            </span>
          </div>
          <Link
            to="/overview"
            search={(prev) => prev}
            className={cn("text-ui underline underline-offset-4", WIDE)}
          >
            {t("scan.dock.view")}
          </Link>
        </Card>
      ) : null}
      {state.phase === "error" ? <Failed reason={state.reason} t={t} onRetry={start} /> : null}
    </fieldset>
  );
}

/**
 * Scan: the main action of the app, pinned at the bottom of the sidebar on every screen. Idle offers Scan (Cmd/Ctrl+R);
 * running and paused show the progress with Pause, Resume and Stop; a finished scan says Done for a few seconds; a failed
 * one stays until retried. Nothing here moves the navigation above it.
 */
export function ScanDock({
  accountIds,
  account,
}: {
  accountIds: readonly string[];
  account: string | undefined;
}) {
  const dock = useScanDock(accountIds, account);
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
