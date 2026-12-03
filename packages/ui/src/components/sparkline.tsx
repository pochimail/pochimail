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

/** A small trend line with a faint area, no axes. Size it with a width class. */
function Sparkline({ data, children, className, ...props }: SparklineProps) {
  const points = plotPoints(
    data.map((point) => point.value),
    WIDTH,
    HEIGHT,
    1,
  );

  return (
    <figure data-slot="sparkline" className={cn("m-0 w-40", className)} {...props}>
      <svg aria-hidden="true" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className="block h-auto w-full">
        <path d={areaPath(points, WIDTH, HEIGHT)} className="fill-ink-5" />
        <path
          d={linePath(points)}
          className="fill-none stroke-ink-2 stroke-[1.5] [stroke-linejoin:round] [vector-effect:non-scaling-stroke]"
        />
      </svg>
      <ChartTable rows={data}>{children}</ChartTable>
    </figure>
  );
}

export { Sparkline, type SparklineProps };
