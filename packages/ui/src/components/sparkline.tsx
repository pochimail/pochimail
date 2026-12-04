import { type ChartPoint, ChartTable } from "@pochimail/ui/components/chart-table";
import { areaPath, linePath, plotPoints } from "@pochimail/ui/lib/chart-geometry";
import { cn } from "@pochimail/ui/lib/utils";
import type * as React from "react";

type SparklineProps = Omit<React.ComponentProps<"figure">, "children"> & {
  data: ChartPoint[];
  /** What the trend shows, read with its table. */
  children: React.ReactNode;
};

const WIDTH = 200;
const HEIGHT = 40;
const DOT_RADIUS = 2;

/** A small trend line with a faint area, no axes. Size it with a width class. One value is a dot, none is empty. */
function Sparkline({ data, children, className, ...props }: SparklineProps) {
  const points = plotPoints(
    data.map((point) => point.value),
    WIDTH,
    HEIGHT,
    DOT_RADIUS,
  );
  const only = points.length === 1 ? points[0] : undefined;

  return (
    <figure data-slot="sparkline" className={cn("m-0 w-40", className)} {...props}>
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
              className="fill-none stroke-ink-2 stroke-[1.5] [stroke-linejoin:round] [vector-effect:non-scaling-stroke] forced-colors:stroke-[CanvasText]"
            />
          </>
        ) : null}
        {only ? (
          <circle
            cx={only.x}
            cy={only.y}
            r={DOT_RADIUS}
            className="fill-ink-2 forced-colors:fill-[CanvasText]"
          />
        ) : null}
      </svg>
      <ChartTable rows={data}>{children}</ChartTable>
    </figure>
  );
}

export { Sparkline, type SparklineProps };
