import { type ChartPoint, ChartTable } from "@pochimail/ui/components/chart-table";
import { areaPath, linePath, plotPoints } from "@pochimail/ui/lib/chart-geometry";
import { cn } from "@pochimail/ui/lib/utils";
import type * as React from "react";

type GrowthPoint = ChartPoint & {
  /** Pochi did this one: marked with a diamond in the pick color. */
  pick?: boolean;
};

type GrowthLineProps = Omit<React.ComponentProps<"figure">, "children"> & {
  data: GrowthPoint[];
  /** What the line shows, read with its table. */
  children: React.ReactNode;
};

const WIDTH = 640;
const HEIGHT = 160;
const INSET = 6;
const DOT_RADIUS = 4;

/**
 * A line that grows over time, with a faint area, the first and last label below and a ringed dot at today. A pick is a
 * diamond, so it is not told apart by color alone. One value is a dot, none is empty.
 */
function GrowthLine({ data, children, className, ...props }: GrowthLineProps) {
  const points = plotPoints(
    data.map((point) => point.value),
    WIDTH,
    HEIGHT,
    INSET,
  );
  const last = points.length - 1;

  return (
    <figure data-slot="growth-line" className={cn("m-0", className)} {...props}>
      <svg
        aria-hidden="true"
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        className="block h-auto w-full overflow-visible"
      >
        {points.length > 1 ? (
          <>
            <path
              d={areaPath(points, WIDTH, HEIGHT)}
              className="fill-ink-5 forced-colors:fill-transparent"
            />
            <path
              d={linePath(points)}
              className="fill-none stroke-ink-1 stroke-[1.5] [stroke-linejoin:round] [vector-effect:non-scaling-stroke] forced-colors:stroke-[CanvasText]"
            />
          </>
        ) : null}
        {data.map((point, index) => {
          const at = points[index];
          if (!at || !(point.pick || index === last)) return null;
          return point.pick ? (
            <rect
              key={point.label}
              x={at.x - DOT_RADIUS}
              y={at.y - DOT_RADIUS}
              width={DOT_RADIUS * 2}
              height={DOT_RADIUS * 2}
              transform={`rotate(45 ${at.x} ${at.y})`}
              className="fill-pick stroke-card stroke-2 forced-colors:fill-[CanvasText] forced-colors:stroke-[Canvas]"
            />
          ) : (
            <circle
              key={point.label}
              cx={at.x}
              cy={at.y}
              r={DOT_RADIUS}
              className="fill-card stroke-ink-1 stroke-2 forced-colors:fill-[Canvas] forced-colors:stroke-[CanvasText]"
            />
          );
        })}
      </svg>
      <div
        aria-hidden="true"
        className="mt-2 flex justify-between gap-4 text-caption text-muted-foreground"
      >
        <span className="min-w-0 truncate">{data[0]?.label}</span>
        {data.length > 1 ? <span className="min-w-0 truncate">{data[last]?.label}</span> : null}
      </div>
      <ChartTable rows={data}>{children}</ChartTable>
    </figure>
  );
}

export { GrowthLine, type GrowthLineProps, type GrowthPoint };
