import { type ChartPoint, ChartTable } from "@pochimail/ui/components/chart-table";
import { HatchPattern } from "@pochimail/ui/components/hatch-pattern";
import { cn } from "@pochimail/ui/lib/utils";
import * as React from "react";

type SpaceSegment = ChartPoint & {
  /** What happens to the segment. Each act has its own pattern, in forced colors too, so the bar reads without color (ADR 0023). */
  pattern: "archive" | "unsubscribe" | "trash" | "call" | "stays" | "kept";
  note?: string;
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
/** The outline of your call and, in forced colors, of what you kept: drawn inside the segment so the bar does not clip it. */
const STROKE = 1.5;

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

/** How each act is drawn, from the patterns in the bar's `defs`. */
function actDrawing(patternId: string) {
  return {
    archive: { fill: `url(#${patternId}-archive)` },
    unsubscribe: { fill: `url(#${patternId}-unsubscribe)` },
    trash: { fill: `url(#${patternId}-trash)` },
    call: {
      className: "fill-transparent stroke-ink-3 forced-colors:stroke-[CanvasText]",
      strokeWidth: STROKE,
      strokeDasharray: "3 2",
    },
    stays: { className: "fill-ink-1 forced-colors:fill-[CanvasText]" },
    kept: {
      className: "fill-ink-3 forced-colors:fill-transparent forced-colors:stroke-[CanvasText]",
      strokeWidth: STROKE,
    },
  } satisfies Record<SpaceSegment["pattern"], React.SVGProps<SVGRectElement>>;
}

/** One act's shape in a box: an outlined act is inset by half its stroke so the whole line shows. */
function ActRect({
  drawing,
  x,
  width,
  height,
  rx,
  act,
}: {
  drawing: React.SVGProps<SVGRectElement>;
  /** Named on the bar's segments, so a check can find an act's shape. */
  act?: SpaceSegment["pattern"];
  x: number;
  width: number;
  height: number;
  rx: number;
}) {
  const inset = drawing.strokeWidth ? STROKE / 2 : 0;
  return (
    <rect
      x={x + inset}
      y={inset}
      width={Math.max(width - inset * 2, 0)}
      height={height - inset * 2}
      rx={rx}
      data-pattern={act}
      {...drawing}
    />
  );
}

function ActPatterns({ id }: { id: string }) {
  return (
    <defs>
      <HatchPattern
        id={`${id}-archive`}
        stripe="fill-pick forced-colors:fill-[CanvasText]"
        ground="fill-pick-soft forced-colors:fill-transparent"
      />
      <HatchPattern
        id={`${id}-unsubscribe`}
        angle={0}
        stripe="fill-pick-ink forced-colors:fill-[CanvasText]"
        ground="fill-pick-soft forced-colors:fill-transparent"
      />
      {/* Solid sage on screen; in forced colors, where every fill is one color, horizontal stripes. */}
      <HatchPattern
        id={`${id}-trash`}
        angle={90}
        stripe="fill-pick-ink forced-colors:fill-[CanvasText]"
        ground="fill-pick-ink forced-colors:fill-transparent"
      />
    </defs>
  );
}

function ActSwatch({
  pattern,
  className,
}: {
  pattern: SpaceSegment["pattern"];
  className?: string;
}) {
  const id = React.useId();
  return (
    <svg aria-hidden="true" className={className}>
      <ActPatterns id={id} />
      <rect width="100%" height="100%" {...actDrawing(id)[pattern]} />
    </svg>
  );
}

/** The whole mailbox in one bar: a segment per act, each named beside its count in a visible key. */
function SpaceBar({ segments, total, children, className, ...props }: SpaceBarProps) {
  const patternId = React.useId();
  const drawing = actDrawing(patternId);

  return (
    <figure data-slot="space-bar" className={cn("m-0 flex flex-col gap-3", className)} {...props}>
      <svg aria-hidden="true" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className="block h-auto w-full">
        <ActPatterns id={patternId} />
        <rect
          width={WIDTH}
          height={HEIGHT}
          rx={RADIUS}
          className="fill-ink-5 forced-colors:fill-transparent forced-colors:stroke-[CanvasText] forced-colors:stroke-1"
        />
        {placeSegments(segments, total).map(({ segment, x, width }) => (
          <ActRect
            key={segment.id}
            drawing={drawing[segment.pattern]}
            act={segment.pattern}
            x={x}
            width={width}
            height={HEIGHT}
            rx={RADIUS}
          />
        ))}
      </svg>
      <ul
        aria-hidden="true"
        className="m-0 flex list-none flex-wrap gap-x-4.5 gap-y-1.5 p-0 text-caption"
      >
        {segments.map((segment) => (
          <li
            key={segment.id}
            className={cn("flex min-w-0 items-center gap-1.5", segment.note && "basis-full")}
          >
            <svg aria-hidden="true" viewBox="0 0 14 10" className="h-2.5 w-3.5 shrink-0">
              <ActRect
                drawing={drawing[segment.pattern]}
                x={0}
                width={14}
                height={10}
                rx={RADIUS}
              />
            </svg>
            <span className="min-w-0 break-words">
              <b className="font-semibold tabular-nums">{segment.valueLabel}</b> {segment.label}
              {segment.note && <span className="text-muted-foreground"> {segment.note}</span>}
            </span>
          </li>
        ))}
      </ul>
      <ChartTable rows={segments}>{children}</ChartTable>
    </figure>
  );
}

export { ActSwatch, SpaceBar, type SpaceBarProps, type SpaceSegment };
