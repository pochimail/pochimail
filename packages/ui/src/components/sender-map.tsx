import { ChartTable } from "@pochimail/ui/components/chart-table";
import { formatCount } from "@pochimail/ui/lib/format-number";
import { layoutTreemap } from "@pochimail/ui/lib/treemap";
import { cn } from "@pochimail/ui/lib/utils";
import type * as React from "react";

type SenderBox = {
  id: string;
  /** The sender's name. */
  label: string;
  /** Emails from this sender: the box area, and the compact number in the box. */
  count: number;
  /** The count already formatted in full for assistive technology, e.g. "41 emails". */
  countLabel: string;
  /** Pochi's pick: the box is striped. The text is what assistive technology adds, e.g. "Pochi would leave it". */
  pick?: string;
};

type SmallerSenders = {
  /** How many senders are grouped. */
  senders: number;
  /** Emails from all of them. */
  emails: number;
};

type SenderMapProps = Omit<React.ComponentProps<"div">, "children" | "onSelect"> & {
  senders: SenderBox[];
  onSelect: (id: string) => void;
  /** Words for the one box that groups the long tail, e.g. { label: "35 smaller senders", countLabel: "112 emails" }. */
  describeSmaller: (smaller: SmallerSenders) => { label: string; countLabel: string };
  /** Formats the counts in the boxes (compact from 10,000). */
  locale?: string | undefined;
  /** What the map shows, read with its table. */
  children: React.ReactNode;
};

const WIDTH = 1000;
const HEIGHT = 500;
const GAP_PX = 1.5;
/** A box smaller than this (in the 1000 by 500 layout) has no room for its text: the name stays for assistive technology only. */
const MIN_TEXT_WIDTH = 90;
const MIN_TEXT_HEIGHT = 80;
/** Senders below this share of all emails, or past this many boxes, are grouped: a box must stay readable at 15 emails and at 100,000. */
const MIN_SHARE = 0.025;
const MAX_BOXES = 20;

const pct = (part: number, whole: number) => `${(part / whole) * 100}%`;

/** The senders that get a box, biggest first, and the long tail that shares one. A tail of one sender keeps its own box. */
function splitTail(senders: SenderBox[]): {
  shown: SenderBox[];
  smaller: SmallerSenders | undefined;
} {
  const sorted = senders.filter((s) => s.count > 0).sort((a, b) => b.count - a.count);
  const total = sorted.reduce((sum, s) => sum + s.count, 0);
  const fits = (s: SenderBox, index: number) => index < MAX_BOXES && s.count / total >= MIN_SHARE;
  const keep = sorted.filter(fits).length;
  const shown = sorted.slice(0, sorted.length - keep === 1 ? sorted.length : keep);
  const tail = sorted.slice(shown.length);
  if (tail.length === 0) return { shown, smaller: undefined };
  return {
    shown,
    smaller: { senders: tail.length, emails: tail.reduce((sum, s) => sum + s.count, 0) },
  };
}

const surface =
  "flex size-full min-w-0 flex-col overflow-hidden rounded-bar border px-2 py-1.5 text-caption leading-tight";

/** A squarified treemap: one box per sender, area = emails, striped when it is Pochi's pick, the long tail in one box. Each sender is a button. */
function SenderMap({
  senders,
  onSelect,
  describeSmaller,
  locale,
  children,
  className,
  ...props
}: SenderMapProps) {
  const { shown, smaller } = splitTail(senders);
  const items = [...shown.map((s) => s.count), ...(smaller ? [smaller.emails] : [])];
  const boxes = layoutTreemap(
    items.map((value, index) => ({ id: String(index), value })),
    WIDTH,
    HEIGHT,
  );
  const hideText = (box: { width: number; height: number }) =>
    box.width < MIN_TEXT_WIDTH || box.height < MIN_TEXT_HEIGHT;

  return (
    <div data-slot="sender-map" className={cn("aspect-2/1 w-full", className)} {...props}>
      <div className="relative size-full">
        {boxes.map((box) => {
          const sender = shown[Number(box.id)];
          const position = {
            left: pct(box.x, WIDTH),
            top: pct(box.y, HEIGHT),
            width: pct(box.width, WIDTH),
            height: pct(box.height, HEIGHT),
            padding: GAP_PX,
          };
          const text = cn("flex min-w-0 flex-col", hideText(box) && "sr-only");
          if (!sender) {
            if (!smaller) return null;
            const words = describeSmaller(smaller);
            return (
              <div key="smaller" data-slot="sender-smaller" style={position} className="absolute">
                <span
                  className={cn(
                    surface,
                    "border-dashed border-ink-3 text-muted-foreground forced-colors:border-[CanvasText]",
                  )}
                >
                  <span className={text}>
                    <span className="truncate font-semibold">{words.label}</span>
                    <span className="truncate tabular-nums">{words.countLabel}</span>
                  </span>
                </span>
              </div>
            );
          }
          return (
            <button
              key={sender.id}
              type="button"
              data-slot="sender-box"
              data-pick={sender.pick ? "true" : undefined}
              onClick={() => onSelect(sender.id)}
              style={position}
              className="group absolute cursor-pointer rounded-bar border-0 bg-transparent text-left focus-visible:z-10 focus-visible:-outline-offset-1"
            >
              <span
                className={cn(
                  surface,
                  "group-hover:border-ink-1 forced-colors:border-[CanvasText]",
                  sender.pick
                    ? "border-pick bg-pick-soft bg-[repeating-linear-gradient(-45deg,var(--pick)_0_1px,transparent_1px_7px)]"
                    : "border-ink-3 bg-ink-5 text-foreground",
                )}
              >
                <span
                  className={cn(
                    text,
                    sender.pick && "w-fit max-w-full rounded-bar bg-pick-soft px-1 text-pick-ink",
                  )}
                >
                  <span className="truncate font-semibold">{sender.label}</span>
                  <span
                    aria-hidden="true"
                    className={cn("truncate tabular-nums", !sender.pick && "text-muted-foreground")}
                  >
                    {formatCount(sender.count, locale)}
                  </span>
                </span>
                <span className="sr-only">{sender.countLabel}</span>
                {sender.pick ? <span className="sr-only">{sender.pick}</span> : null}
              </span>
            </button>
          );
        })}
      </div>
      <ChartTable
        rows={senders.map((sender) => ({
          label: sender.label,
          valueLabel: [sender.countLabel, sender.pick].filter(Boolean).join(", "),
        }))}
      >
        {children}
      </ChartTable>
    </div>
  );
}

export { type SenderBox, SenderMap, type SenderMapProps, type SmallerSenders };
