import { type ChartPoint, ChartTable } from "@pochimail/ui/components/chart-table";
import { areaPath, linePath, plotPoints } from "@pochimail/ui/lib/chart-geometry";
import { cn } from "@pochimail/ui/lib/utils";
import type * as React from "react";

type GrowthPoint = ChartPoint & {
  /** Marked in the pick color: Pochi did this one. */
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

/** A line that grows over time, with a faint area, the first and last label below, and a ringed dot at today. */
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
        <path d={areaPath(points, WIDTH, HEIGHT)} className="fill-ink-5" />
        <path
          d={linePath(points)}
          className="fill-none stroke-ink-1 stroke-[1.5] [stroke-linejoin:round] [vector-effect:non-scaling-stroke]"
        />
        {data.map((point, index) =>
          point.pick || index === last ? (
            <circle
              key={point.label}
              cx={points[index]?.x}
              cy={points[index]?.y}
              r={DOT_RADIUS}
              className={point.pick ? "fill-pick" : "fill-card stroke-ink-1 stroke-2"}
            />
          ) : null,
        )}
      </svg>
      <div
        aria-hidden="true"
        className="mt-2 flex justify-between text-caption text-muted-foreground"
      >
        <span>{data[0]?.label}</span>
        <span>{data[last]?.label}</span>
      </div>
      <ChartTable rows={data}>{children}</ChartTable>
    </figure>
  );
}

export { GrowthLine, type GrowthLineProps, type GrowthPoint };
