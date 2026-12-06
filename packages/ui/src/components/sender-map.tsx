import { type ChartPoint, ChartTable } from "@pochimail/ui/components/chart-table";
import { HatchPattern } from "@pochimail/ui/components/hatch-pattern";
import { MAP_HEIGHT, MAP_WIDTH } from "@pochimail/ui/lib/sender-map-layout";
import { layoutTreemap, type TreemapBox } from "@pochimail/ui/lib/treemap";
import { cn } from "@pochimail/ui/lib/utils";
import * as React from "react";

type SenderBox = ChartPoint & {
  /** Pochi's pick: the box is striped. Say what a pick means in the map's caption and in `valueLabel`. */
  pick?: boolean;
  /** The box whose sender is open beside the map: outlined, and pressed for assistive tech. */
  selected?: boolean;
};

type SmallerSenders = ChartPoint & {
  /** How many of the grouped senders are picks, in words, e.g. "6 picks". Leave it out when there are none. */
  picks?: string | undefined;
};

type SenderMapProps = Omit<React.ComponentProps<"div">, "children" | "onSelect"> & {
  /** The senders that get their own box (see `splitTail`). `label` is the name, `valueLabel` the count in words. */
  senders: SenderBox[];
  /** The one box that groups the long tail, with its own words. It is not a button: say in `valueLabel` where those senders are. */
  smaller?: SmallerSenders | undefined;
  /** Gets the `id` of the box that was chosen. */
  onSelect: (id: string) => void;
  /** What the map shows, read with its table. */
  children: React.ReactNode;
};

const GAP_PX = 1.5;

const pct = (part: number, whole: number) => `${(part / whole) * 100}%`;

type Tone = "plain" | "pick" | "smaller";

const surface =
  "relative flex size-full min-w-0 flex-col overflow-hidden rounded-bar border px-2 py-1.5 text-caption leading-tight";

const toneClass: Record<Tone, string> = {
  plain: "border-ink-3 bg-ink-5 text-foreground",
  pick: "border-pick bg-pick-soft",
  smaller: "border-dashed border-ink-3 text-muted-foreground",
};

/** Where a box sits in the map, in percent of the map. */
const placeOf = (box: TreemapBox): React.CSSProperties => ({
  left: pct(box.x, MAP_WIDTH),
  top: pct(box.y, MAP_HEIGHT),
  width: pct(box.width, MAP_WIDTH),
  height: pct(box.height, MAP_HEIGHT),
  padding: GAP_PX,
});

type BoxFaceProps = {
  tone: Tone;
  point: ChartPoint;
  hatchId: string;
  selected?: boolean | undefined;
  children?: React.ReactNode;
};

/** What a box shows: its name and its count, striped when it is a pick. */
function BoxFace({ tone, point, hatchId, selected, children }: BoxFaceProps) {
  return (
    <span
      className={cn(
        surface,
        "group-hover:border-ink-1 forced-colors:border-[CanvasText]",
        toneClass[tone],
        selected && "border-2 border-foreground",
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
          tone === "pick" && "w-fit max-w-full rounded-bar bg-pick-soft px-1 text-pick-ink",
        )}
      >
        <span className="truncate font-semibold">{point.label}</span>
        <span className={cn("truncate tabular-nums", tone === "plain" && "text-muted-foreground")}>
          {point.valueLabel}
        </span>
        {children}
      </span>
    </span>
  );
}

/** A squarified treemap: one box per sender, area = emails, striped when it is Pochi's pick, the long tail in one dashed box. Every sender box is a button; the tail box only shows. */
function SenderMap({ senders, smaller, onSelect, children, className, ...props }: SenderMapProps) {
  const hatchId = React.useId();
  const entries = [...senders, ...(smaller ? [smaller] : [])];
  const boxes = layoutTreemap(entries, MAP_WIDTH, MAP_HEIGHT);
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
              <button
                key={sender.id}
                type="button"
                title={sender.label}
                aria-pressed={sender.selected === undefined ? undefined : sender.selected}
                data-slot="sender-box"
                data-pick={sender.pick ? "true" : undefined}
                onClick={() => onSelect(sender.id)}
                style={placeOf(box)}
                className="group absolute cursor-pointer rounded-bar border-0 bg-transparent text-left focus-visible:z-10 focus-visible:-outline-offset-1"
              >
                <BoxFace
                  tone={sender.pick ? "pick" : "plain"}
                  point={sender}
                  hatchId={hatchId}
                  selected={sender.selected}
                />
              </button>
            );
          if (!smaller) return null;
          return (
            <div
              key={smaller.id}
              title={smaller.label}
              data-slot="sender-smaller"
              style={placeOf(box)}
              className="absolute"
            >
              <BoxFace tone="smaller" point={smaller} hatchId={hatchId}>
                {smaller.picks ? <span className="truncate">{smaller.picks}</span> : null}
              </BoxFace>
            </div>
          );
        })}
      </div>
      <ChartTable rows={[...senders, ...(smaller ? [{ ...smaller, note: smaller.picks }] : [])]}>
        {children}
      </ChartTable>
    </div>
  );
}

export { type SenderBox, SenderMap, type SenderMapProps, type SmallerSenders };
