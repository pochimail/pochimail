import { ChartTable } from "@pochimail/ui/components/chart-table";
import { HatchPattern } from "@pochimail/ui/components/hatch-pattern";
import { cn } from "@pochimail/ui/lib/utils";
import * as React from "react";

type SpaceSegment = {
  /** E.g. "Stays". */
  label: string;
  value: number;
  /** The value already formatted, e.g. "520 MB". */
  valueLabel: string;
  /** Hatched is space that can go, solid is space that stays: the pattern, not a color, tells them apart. */
  pattern: "solid" | "hatched";
};

type SpaceBarProps = Omit<React.ComponentProps<"figure">, "children"> & {
  segments: SpaceSegment[];
  /** What the whole bar stands for, in the same unit as the segment values (e.g. the mailbox size). */
  total: number;
  /** What the bar shows, read with its table. */
  children: React.ReactNode;
};

const WIDTH = 400;
const HEIGHT = 14;
const GAP = 2;
const RADIUS = 3;
/** A segment that is not empty stays wide enough to see and to tell its pattern, next to one that fills the bar. */
const MIN_SEGMENT = 8;

const clean = (value: number) => (Number.isFinite(value) ? Math.max(0, value) : 0);

/** Widths in the bar: proportional to the whole, none below the minimum, never past the end. */
function placeSegments(segments: SpaceSegment[], total: number) {
  const visible = segments.filter((segment) => clean(segment.value) > 0);
  const whole = Math.max(clean(total), ...visible.map((segment) => clean(segment.value)), 1);
  const sum = visible.reduce((acc, segment) => acc + clean(segment.value), 0);
  const wanted = visible.map((segment) =>
    Math.max((clean(segment.value) / Math.max(whole, sum)) * WIDTH, MIN_SEGMENT),
  );
  const available = WIDTH - GAP * Math.max(visible.length - 1, 0);
  const scale = Math.min(1, available / wanted.reduce((acc, width) => acc + width, 0));
  let x = 0;
  return visible.map((segment, index) => {
    const width = (wanted[index] ?? 0) * scale;
    const placed = { segment, x, width };
    x += width + GAP;
    return placed;
  });
}

/** How much stays and how much can go, out of the whole: a track, a solid segment and a hatched one. */
function SpaceBar({ segments, total, children, className, ...props }: SpaceBarProps) {
  const hatchId = React.useId();
  const fillOf = (pattern: SpaceSegment["pattern"]) =>
    pattern === "hatched"
      ? { fill: `url(#${hatchId})` }
      : { className: "fill-ink-1 forced-colors:fill-[CanvasText]" };

  return (
    <figure data-slot="space-bar" className={cn("m-0 flex flex-col gap-3", className)} {...props}>
      <svg aria-hidden="true" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className="block h-auto w-full">
        <defs>
          <HatchPattern id={hatchId} stripe="fill-ink-1 forced-colors:fill-[CanvasText]" />
        </defs>
        <rect
          width={WIDTH}
          height={HEIGHT}
          rx={RADIUS}
          className="fill-ink-5 forced-colors:fill-transparent forced-colors:stroke-[CanvasText] forced-colors:stroke-1"
        />
        {placeSegments(segments, total).map(({ segment, x, width }) => (
          <rect
            key={segment.label}
            x={x}
            width={width}
            height={HEIGHT}
            rx={RADIUS}
            {...fillOf(segment.pattern)}
          />
        ))}
      </svg>
      <ul
        aria-hidden="true"
        className="m-0 flex list-none flex-wrap gap-x-4.5 gap-y-1.5 p-0 text-caption text-muted-foreground"
      >
        {segments.map((segment) => (
          <li key={segment.label} className="flex min-w-0 items-center gap-1.5">
            <svg aria-hidden="true" viewBox="0 0 10 10" className="size-2.5 shrink-0">
              <rect width="10" height="10" rx={RADIUS / 2} {...fillOf(segment.pattern)} />
            </svg>
            <span className="min-w-0 break-words">
              {segment.label} {segment.valueLabel}
            </span>
          </li>
        ))}
      </ul>
      <ChartTable rows={segments}>{children}</ChartTable>
    </figure>
  );
}

export { SpaceBar, type SpaceBarProps, type SpaceSegment };
