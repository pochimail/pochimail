import { type ChartPoint, ChartTable } from "@pochimail/ui/components/chart-table";
import { cn } from "@pochimail/ui/lib/utils";
import type * as React from "react";

type BarPoint = ChartPoint & {
  /** Drawn in the pick color: Pochi would act on this one. */
  pick?: boolean;
};

type BarChartProps = Omit<React.ComponentProps<"figure">, "children"> & {
  data: BarPoint[];
  /** What the chart shows, read with its table. */
  children: React.ReactNode;
};

const WIDTH = 320;
const HEIGHT = 96;
const GAP = 4;
const RADIUS = 3;

/** Bars on a zero baseline, tallest at full height. Ink, except Pochi's picks. */
function BarChart({ data, children, className, ...props }: BarChartProps) {
  const max = Math.max(...data.map((point) => point.value), 1);
  const barWidth = (WIDTH - GAP * (data.length - 1)) / Math.max(data.length, 1);

  return (
    <figure data-slot="bar-chart" className={cn("m-0", className)} {...props}>
      <svg
        aria-hidden="true"
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        className="block h-auto w-full overflow-visible"
      >
        {data.map((point, index) => {
          const height = (point.value / max) * HEIGHT;
          return (
            <rect
              key={point.label}
              x={index * (barWidth + GAP)}
              y={HEIGHT - height}
              width={barWidth}
              height={height}
              rx={Math.min(RADIUS, barWidth / 2)}
              className={point.pick ? "fill-pick" : "fill-ink-2"}
            />
          );
        })}
      </svg>
      <ChartTable rows={data}>{children}</ChartTable>
    </figure>
  );
}

export { BarChart, type BarChartProps, type BarPoint };
