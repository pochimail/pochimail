import { Button } from "@pochimail/ui/components/button";
import { type T, useLocale, useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { cn } from "@pochimail/ui/lib/utils";
import { Link } from "@tanstack/react-router";
import { CheckIcon, PlayIcon, ScanLineIcon, TriangleAlertIcon } from "lucide-react";
import { createElement, type ReactNode } from "react";
import { sinceLabel } from "../../lib/since-label.ts";
import type { ScanDockState } from "./use-scan-dock.ts";

/** Hides the wording in the icon rail (760–960px): the dock keeps its icon, ring and tooltip there. */
const PLAY = createElement(PlayIcon);
export const WIDE = "@max-desktop:hidden";
export const REVEAL =
  "opacity-0 transition-opacity duration-(--duration-press) group-hover/dock:opacity-100 group-focus-within/dock:opacity-100 focus-visible:opacity-100 motion-reduce:transition-none";

type Active = Extract<ScanDockState, { processed: number }>;

const progressText = (state: Active, t: T): string =>
  state.total === null
    ? t("scan.dock.progressNoTotal", { processed: state.processed })
    : t("scan.dock.progress", { processed: state.processed, total: state.total });

/** What a screen reader hears: the state, and progress only at 25% steps. */
export const announcement = (state: ScanDockState, t: T): string => {
  switch (state.phase) {
    case "running":
      return state.total === null
        ? t("scan.dock.running")
        : `${t("scan.dock.running")} ${Math.floor(state.percent / 25) * 25}%`;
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

const idleMeta = (state: ScanDockState, now: number, locale: string, t: T): string => {
  if (state.phase !== "idle") return "";
  if (state.lastAt !== null)
    return t("scan.dock.last", {
      when: sinceLabel(state.lastAt, now, locale, t),
      count: state.sorted,
    });
  return t("scan.dock.never");
};

const Chip = ({ children }: { children: ReactNode }) => (
  <kbd className="rounded-md border border-current/40 px-1.5 py-0.5 font-sans text-overline text-current opacity-80">
    {children}
  </kbd>
);

type Parts = {
  icon: ReactNode;
  title: string;
  meta: string | null;
  percent: number | null;
  trailing: ReactNode;
  error: boolean;
  main: (() => void) | undefined;
  railLabel: string;
};

export type DockActions = {
  start: () => void;
  pause: () => void;
  resume: () => void;
  stop: () => void;
};

/** One state of the dock, as the parts both layouts draw: nothing here depends on the layout. */
export function useParts(
  state: ScanDockState,
  now: number,
  canStart: boolean,
  actions: DockActions,
  hint: string,
): Parts {
  const t = useT();
  const locale = useLocale();
  const icon = <ScanLineIcon />;
  const iconButton = (label: string, onClick: () => void, glyph: ReactNode, visible = false) => (
    <Button
      variant="ghost"
      size="icon"
      className={cn("size-7", !visible && REVEAL)}
      aria-label={label}
      title={label}
      onClick={onClick}
    >
      {glyph}
    </Button>
  );
  switch (state.phase) {
    case "idle": {
      const meta = idleMeta(state, now, locale, t);
      return {
        icon,
        title: t("scan.dock.action"),
        meta,
        percent: null,
        trailing: <Chip>{hint}</Chip>,
        error: false,
        main: canStart ? actions.start : undefined,
        railLabel: `${t("scan.dock.action")} · ${meta}`,
      };
    }
    case "running":
    case "paused": {
      const paused = state.phase === "paused";
      const text = progressText(state, t);
      const title = paused ? t("scan.dock.paused", { progress: text }) : t("scan.dock.running");
      return {
        icon: paused ? PLAY : icon,
        title,
        meta: paused ? null : text,
        percent: state.total === null ? null : state.percent,
        trailing: paused
          ? iconButton(
              t("scan.dock.stop"),
              actions.stop,
              <span className="text-caption">{t("scan.dock.stop")}</span>,
              true,
            )
          : null,
        error: false,
        main: undefined,
        railLabel: `${title} ${paused ? "" : `· ${text}`}`,
      };
    }
    case "done":
      return {
        icon: <CheckIcon className="animate-finding-in" />,
        title: t("scan.dock.done", { count: state.sorted }),
        meta: null,
        percent: 100,
        trailing: (
          <Link
            to="/overview"
            search={(prev) => prev}
            className="text-caption underline underline-offset-4"
          >
            {t("scan.dock.view")}
          </Link>
        ),
        error: false,
        main: undefined,
        railLabel: t("scan.dock.done", { count: state.sorted }),
      };
    case "error":
      return {
        icon: <TriangleAlertIcon />,
        title: t("scan.dock.failed"),
        meta: t(`scan.dock.reason.${state.reason}`),
        percent: null,
        trailing: (
          <Button variant="ghost" size="sm" onClick={actions.start}>
            {t("scan.dock.retry")}
          </Button>
        ),
        error: true,
        main: undefined,
        railLabel: t("scan.dock.failed"),
      };
  }
}
