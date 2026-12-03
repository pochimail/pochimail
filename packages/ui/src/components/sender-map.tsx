import { ChartTable } from "@pochimail/ui/components/chart-table";
import { layoutTreemap } from "@pochimail/ui/lib/treemap";
import { cn } from "@pochimail/ui/lib/utils";
import type * as React from "react";

type SenderBox = {
  id: string;
  /** The sender's name. */
  label: string;
  /** Emails from this sender: the box area. */
  count: number;
  /** The count already formatted, e.g. "41 emails". */
  countLabel: string;
  /** Pochi's pick: the box is striped. The text is what assistive technology adds, e.g. "Pochi would leave it". */
  pick?: string;
};

type SenderMapProps = Omit<React.ComponentProps<"div">, "children" | "onSelect"> & {
  senders: SenderBox[];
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

/** A squarified treemap: one box per sender, area = emails, striped when it is Pochi's pick. Each box is a button. */
function SenderMap({ senders, onSelect, children, className, ...props }: SenderMapProps) {
  const byId = new Map(senders.map((sender) => [sender.id, sender]));
  const boxes = layoutTreemap(
    senders.map((sender) => ({ id: sender.id, value: sender.count })),
    WIDTH,
    HEIGHT,
  );

  return (
    <div data-slot="sender-map" className={cn("aspect-2/1 w-full", className)} {...props}>
      <div className="relative size-full">
        {boxes.map((box) => {
          const sender = byId.get(box.id);
          if (!sender) return null;
          return (
            <button
              key={sender.id}
              type="button"
              data-slot="sender-box"
              data-pick={sender.pick ? "true" : undefined}
              onClick={() => onSelect(sender.id)}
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
                  "flex size-full min-w-0 flex-col overflow-hidden rounded-bar px-2 py-1.5 text-caption leading-tight",
                  "group-hover:outline group-hover:outline-ink-2",
                  sender.pick
                    ? "bg-pick-soft bg-[repeating-linear-gradient(-45deg,color-mix(in_srgb,var(--pick)_55%,transparent)_0_1px,transparent_1px_7px)] text-pick-ink"
                    : "bg-ink-5 text-foreground",
                )}
              >
                <span
                  className={cn(
                    "flex min-w-0 flex-col",
                    (box.width < MIN_TEXT_WIDTH || box.height < MIN_TEXT_HEIGHT) && "sr-only",
                  )}
                >
                  <span className="truncate font-semibold">{sender.label}</span>
                  <span
                    className={cn("truncate tabular-nums", !sender.pick && "text-muted-foreground")}
                  >
                    {sender.countLabel}
                  </span>
                  {sender.pick ? <span className="sr-only">{sender.pick}</span> : null}
                </span>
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

export { type SenderBox, SenderMap, type SenderMapProps };
