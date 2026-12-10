import { type ChartPoint, ChartTable } from "@pochimail/ui/components/chart-table";
import { HatchPattern } from "@pochimail/ui/components/hatch-pattern";
import { cn } from "@pochimail/ui/lib/utils";
import * as React from "react";

type BarPoint = ChartPoint & {
  pick?: boolean;
};

type BarChartProps = Omit<React.ComponentProps<"figure">, "children"> & {
  data: BarPoint[];
  children: React.ReactNode;
};

const WIDTH = 320;
const HEIGHT = 96;
const GAP = 4;
const RADIUS = 3;
const MIN_BAR = 2;
const MAX_BAR_WIDTH = 64;

function BarChart({ data, children, className, ...props }: BarChartProps) {
  const pickId = React.useId();
  const values = data.map((point) => (Number.isFinite(point.value) ? Math.max(0, point.value) : 0));
  const max = Math.max(...values, 1);
  const count = Math.max(data.length, 1);
  const gap = Math.min(GAP, (WIDTH / count) * 0.25);
  const barWidth = Math.min(MAX_BAR_WIDTH, (WIDTH - gap * (count - 1)) / count);

  return (
    <figure data-slot="bar-chart" className={cn("m-0", className)} {...props}>
      <svg
        aria-hidden="true"
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        className="block h-auto w-full overflow-visible"
      >
        <defs>
          <HatchPattern
            id={pickId}
            stripe="fill-pick forced-colors:fill-[CanvasText]"
            ground="fill-pick-soft forced-colors:fill-transparent"
          />
        </defs>
        {data.map((point, index) => {
          const value = values[index] ?? 0;
          const height = value > 0 ? Math.max((value / max) * HEIGHT, MIN_BAR) : 0;
          return (
            <rect
              key={point.id}
              x={index * (barWidth + gap)}
              y={HEIGHT - height}
              width={barWidth}
              height={height}
              rx={Math.min(RADIUS, barWidth / 2)}
              fill={point.pick ? `url(#${pickId})` : undefined}
              className={
                point.pick
                  ? "stroke-pick stroke-[1.5] [vector-effect:non-scaling-stroke] forced-colors:stroke-[CanvasText]"
                  : "fill-ink-2 forced-colors:fill-[CanvasText]"
              }
            />
          );
        })}
      </svg>
      <ChartTable rows={data}>{children}</ChartTable>
    </figure>
  );
}

export { BarChart, type BarChartProps, type BarPoint };
