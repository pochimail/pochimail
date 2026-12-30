import { type ChartPoint, ChartTable } from "@pochimail/ui/components/chart-table";
import { HatchPattern } from "@pochimail/ui/components/hatch-pattern";
import { Skeleton } from "@pochimail/ui/components/skeleton";
import { cn } from "@pochimail/ui/lib/utils";
import * as React from "react";

type ActPattern = "archive" | "unsubscribe" | "trash" | "call" | "stays" | "kept" | "canGo";

type SpaceSegment = ChartPoint & {
  pattern: ActPattern | "unread";
  note?: string;
  hint?: string;
};

const BAR_SIZE = { sm: "h-2.5", md: "h-3.5", lg: "h-5.5" } as const;

type SpaceBarProps = Omit<React.ComponentProps<"figure">, "children"> & {
  segments: SpaceSegment[];
  total: number;
  size?: keyof typeof BAR_SIZE;
  legend?: "row" | "columns";
  children: React.ReactNode;
};

const STROKE = 1.5;

const clean = (value: number) => (Number.isFinite(value) ? Math.max(0, value) : 0);

function shareSegments(segments: SpaceSegment[], total: number) {
  const visible = segments.filter((segment) => clean(segment.value) > 0);
  const sum = visible.reduce((acc, segment) => acc + clean(segment.value), 0);
  const whole = Math.max(clean(total), sum, 1);
  return visible.map((segment) => ({ segment, share: (clean(segment.value) / whole) * 100 }));
}

function actDrawing(patternId: string) {
  return {
    archive: { fill: `url(#${patternId}-archive)` },
    unsubscribe: { fill: `url(#${patternId}-unsubscribe)` },
    trash: { fill: `url(#${patternId}-trash)` },
    canGo: { fill: `url(#${patternId}-canGo)` },
    call: {
      className: "fill-transparent stroke-ink-3 forced-colors:stroke-[CanvasText]",
      strokeWidth: STROKE * 2,
      strokeDasharray: "3 2",
    },
    stays: { className: "fill-ink-1 forced-colors:fill-[CanvasText]" },
    kept: {
      className: "fill-ink-3 forced-colors:fill-transparent forced-colors:stroke-[CanvasText]",
      strokeWidth: STROKE * 2,
    },
  } satisfies Record<ActPattern, React.SVGProps<SVGRectElement>>;
}

function SegmentFill({
  pattern,
  drawing,
  marked,
  className,
}: {
  pattern: SpaceSegment["pattern"];
  drawing: ReturnType<typeof actDrawing>;
  marked: boolean;
  className: string;
}) {
  if (pattern === "unread") return <Skeleton data-pattern={pattern} className={className} />;
  return (
    <svg aria-hidden="true" className={cn("overflow-hidden", className)}>
      <rect
        width="100%"
        height="100%"
        data-pattern={marked ? pattern : undefined}
        {...drawing[pattern]}
      />
    </svg>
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
      <HatchPattern
        id={`${id}-trash`}
        angle={90}
        stripe="fill-pick-ink forced-colors:fill-[CanvasText]"
        ground="fill-pick-ink forced-colors:fill-transparent"
      />
      <HatchPattern
        id={`${id}-canGo`}
        angle={45}
        stripe="fill-ink-2 forced-colors:fill-[CanvasText]"
        ground="fill-ink-5 forced-colors:fill-transparent"
      />
    </defs>
  );
}

function ActSwatch({ pattern, className }: { pattern: ActPattern; className?: string }) {
  const id = React.useId();
  return (
    <svg aria-hidden="true" className={className}>
      <ActPatterns id={id} />
      <rect width="100%" height="100%" {...actDrawing(id)[pattern]} />
    </svg>
  );
}

function SpaceBar({
  segments,
  total,
  size = "md",
  legend = "row",
  children,
  className,
  ...props
}: SpaceBarProps) {
  const patternId = React.useId();
  const drawing = actDrawing(patternId);

  return (
    <figure data-slot="space-bar" className={cn("m-0 flex flex-col gap-2.5", className)} {...props}>
      <svg aria-hidden="true" className="absolute size-0">
        <ActPatterns id={patternId} />
      </svg>
      <div
        aria-hidden="true"
        className={cn("flex w-full gap-0.5 overflow-hidden rounded-bar", BAR_SIZE[size])}
      >
        {shareSegments(segments, total).map(({ segment, share }) => (
          <div
            key={segment.id}
            data-segment={segment.pattern}
            className="min-w-0.75 shrink"
            style={{ flexBasis: `${share}%` }}
          >
            <SegmentFill
              pattern={segment.pattern}
              drawing={drawing}
              marked
              className="block size-full rounded-none"
            />
          </div>
        ))}
      </div>
      <ul
        aria-hidden="true"
        className={cn(
          "m-0 list-none p-0 text-caption",
          legend === "columns"
            ? "grid grid-cols-[auto_auto_auto_minmax(0,1fr)] gap-x-2 gap-y-1"
            : "flex flex-wrap gap-x-5.5 gap-y-1.5",
        )}
      >
        {segments.map((segment) => (
          <li
            key={segment.id}
            title={segment.hint}
            className={cn(
              "min-w-0 items-baseline gap-x-2",
              legend === "columns" ? "col-span-full grid grid-cols-subgrid" : "flex",
            )}
          >
            <SegmentFill
              pattern={segment.pattern}
              drawing={drawing}
              marked={false}
              className="h-2.5 w-3.5 shrink-0 self-center rounded-bar"
            />
            <b className="font-semibold tabular-nums">{segment.valueLabel}</b>
            <span className="min-w-0 break-words">{segment.label}</span>
            {segment.note && (
              <span className="min-w-0 break-words text-muted-foreground">{segment.note}</span>
            )}
          </li>
        ))}
      </ul>
      <ChartTable rows={segments}>{children}</ChartTable>
    </figure>
  );
}

export { type ActPattern, ActSwatch, SpaceBar, type SpaceBarProps, type SpaceSegment };
