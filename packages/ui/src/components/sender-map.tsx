import { type ChartPoint, ChartTable } from "@pochimail/ui/components/chart-table";
import { HatchPattern } from "@pochimail/ui/components/hatch-pattern";
import { layoutTreemap, type TreemapBox } from "@pochimail/ui/lib/treemap";
import { cn } from "@pochimail/ui/lib/utils";
import * as React from "react";

type SenderBox = ChartPoint & {
  /** Pochi's pick: the box is striped. Say what a pick means in the map's caption and in `valueLabel`. */
  pick?: boolean;
};

type SmallerSenders = ChartPoint & {
  /** How many of the grouped senders are picks, in words, e.g. "6 picks". Leave it out when there are none. */
  picks?: string | undefined;
};

type SenderMapProps = Omit<React.ComponentProps<"div">, "children" | "onSelect"> & {
  /** The senders that get their own box (see `splitTail`). `label` is the name, `valueLabel` the count in words. */
  senders: SenderBox[];
  /** The one box that groups the long tail, with its own words. It selects like a sender. */
  smaller?: SmallerSenders | undefined;
  /** Gets the `id` of the box that was chosen. */
  onSelect: (id: string) => void;
  /** What the map shows, read with its table. */
  children: React.ReactNode;
};

const WIDTH = 1000;
const HEIGHT = 500;
const GAP_PX = 1.5;
/** A box smaller than this (in the 1000 by 500 layout) has no room for its text: the name stays for assistive technology only. */
const MIN_TEXT_WIDTH = 90;
const MIN_TEXT_HEIGHT = 80;

const pct = (part: number, whole: number) => `${(part / whole) * 100}%`;

type Tone = "plain" | "pick" | "smaller";

const surface =
  "relative flex size-full min-w-0 flex-col overflow-hidden rounded-bar border px-2 py-1.5 text-caption leading-tight";

const toneClass: Record<Tone, string> = {
  plain: "border-ink-3 bg-ink-5 text-foreground",
  pick: "border-pick bg-pick-soft",
  smaller: "border-dashed border-ink-3 text-muted-foreground",
};

type MapBoxProps = {
  tone: Tone;
  point: ChartPoint;
  box: TreemapBox;
  hatchId: string;
  onSelect: (id: string) => void;
  children?: React.ReactNode;
};

/** One box of the map: a button that reports its point's id. */
function MapBox({ tone, point, box, hatchId, onSelect, children }: MapBoxProps) {
  const hideText = box.width < MIN_TEXT_WIDTH || box.height < MIN_TEXT_HEIGHT;
  return (
    <button
      type="button"
      data-slot={tone === "smaller" ? "sender-smaller" : "sender-box"}
      data-pick={tone === "pick" ? "true" : undefined}
      onClick={() => onSelect(point.id)}
      style={{
        left: pct(box.x, WIDTH),
        top: pct(box.y, HEIGHT),
        width: pct(box.width, WIDTH),
        height: pct(box.height, HEIGHT),
        padding: GAP_PX,
      }}
      className="group absolute cursor-pointer rounded-bar border-0 bg-transparent text-left focus-visible:z-10 focus-visible:-outline-offset-1"
    >
      <span
        className={cn(
          surface,
          "group-hover:border-ink-1 forced-colors:border-[CanvasText]",
          toneClass[tone],
        )}
      >
        {tone === "pick" ? (
          <svg aria-hidden="true" className="pointer-events-none absolute inset-0 size-full">
            <rect width="100%" height="100%" fill={`url(#${hatchId})`} />
          </svg>
        ) : null}
        <span
          className={cn(
            "relative flex min-w-0 flex-col",
            hideText && "sr-only",
            tone === "pick" && "w-fit max-w-full rounded-bar bg-pick-soft px-1 text-pick-ink",
          )}
        >
          <span className="truncate font-semibold">{point.label}</span>
          <span
            className={cn("truncate tabular-nums", tone === "plain" && "text-muted-foreground")}
          >
            {point.valueLabel}
          </span>
          {children}
        </span>
      </span>
    </button>
  );
}

/** A squarified treemap: one box per sender, area = emails, striped when it is Pochi's pick, the long tail in one dashed box. Every box is a button. */
function SenderMap({ senders, smaller, onSelect, children, className, ...props }: SenderMapProps) {
  const hatchId = React.useId();
  const entries = [...senders, ...(smaller ? [smaller] : [])];
  const boxes = layoutTreemap(entries, WIDTH, HEIGHT);
  const senderById = new Map(senders.map((sender) => [sender.id, sender]));

  return (
    <div data-slot="sender-map" className={cn("aspect-2/1 w-full", className)} {...props}>
      <div className="relative size-full">
        <svg aria-hidden="true" width="0" height="0" className="absolute">
          <defs>
            <HatchPattern id={hatchId} stripe="fill-pick forced-colors:fill-[CanvasText]" />
          </defs>
        </svg>
        {boxes.map((box) => {
          const sender = senderById.get(box.id);
          if (sender)
            return (
              <MapBox
                key={sender.id}
                tone={sender.pick ? "pick" : "plain"}
                point={sender}
                box={box}
                hatchId={hatchId}
                onSelect={onSelect}
              />
            );
          if (!smaller) return null;
          return (
            <MapBox
              key={smaller.id}
              tone="smaller"
              point={smaller}
              box={box}
              hatchId={hatchId}
              onSelect={onSelect}
            >
              {smaller.picks ? <span className="truncate">{smaller.picks}</span> : null}
            </MapBox>
          );
        })}
      </div>
      <ChartTable rows={entries}>{children}</ChartTable>
    </div>
  );
}

export { type SenderBox, SenderMap, type SenderMapProps, type SmallerSenders };
