import { ChartTable } from "@pochimail/ui/components/chart-table";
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
const STRIPE = 2;
const STRIPE_STEP = 6;

/** How much stays and how much can go, out of the whole: a track, a solid segment and a hatched one. */
function SpaceBar({ segments, total, children, className, ...props }: SpaceBarProps) {
  const hatchId = React.useId();
  const fillOf = (pattern: SpaceSegment["pattern"]) =>
    pattern === "hatched" ? { fill: `url(#${hatchId})` } : { className: "fill-ink-1" };
  const placed = segments.reduce<{ segment: SpaceSegment; x: number; width: number }[]>(
    (acc, segment) => {
      const previous = acc.at(-1);
      const x = previous ? previous.x + previous.width + GAP : 0;
      return [...acc, { segment, x, width: (segment.value / total) * WIDTH }];
    },
    [],
  );

  return (
    <figure data-slot="space-bar" className={cn("m-0 flex flex-col gap-3", className)} {...props}>
      <svg aria-hidden="true" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className="block h-auto w-full">
        <defs>
          <pattern
            id={hatchId}
            width={STRIPE_STEP}
            height={STRIPE_STEP}
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(-45)"
          >
            <rect width={STRIPE} height={STRIPE_STEP} className="fill-ink-1" />
          </pattern>
        </defs>
        <rect width={WIDTH} height={HEIGHT} rx={RADIUS} className="fill-ink-5" />
        {placed.map(({ segment, x, width }) => (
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
          <li key={segment.label} className="flex items-center gap-1.5">
            <svg aria-hidden="true" viewBox="0 0 10 10" className="size-2.5 shrink-0">
              <rect width="10" height="10" rx={RADIUS / 2} {...fillOf(segment.pattern)} />
            </svg>
            {segment.label} {segment.valueLabel}
          </li>
        ))}
      </ul>
      <ChartTable rows={segments}>{children}</ChartTable>
    </figure>
  );
}

export { SpaceBar, type SpaceBarProps, type SpaceSegment };
