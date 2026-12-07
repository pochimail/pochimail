import { cn } from "@pochimail/ui/lib/utils";
import type * as React from "react";

/** One kind of document: its glyph, name and count, how much is saved and where it goes. The whole card selects the kind, so a card that can be shown answers hover and the shown one wears a 2 px ink border; the foot's own controls (the folder's Change) sit above it, so no control sits inside another. */
function KindCard({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="kind-card"
      className={cn(
        "relative flex min-w-0 flex-col gap-3 rounded-xl border border-transparent bg-muted p-4 outline-none transition-colors motion-reduce:transition-none has-[[data-slot=kind-card-select]:enabled:hover]:border-ink-3 has-[[data-slot=kind-card-select]:enabled:hover]:bg-card has-[[aria-pressed=true]]:border-foreground has-[[aria-pressed=true]]:bg-card has-[[aria-pressed=true]]:shadow-sm has-[[aria-pressed=true]]:ring-1 has-[[aria-pressed=true]]:ring-foreground has-[[aria-pressed=true]]:forced-colors:border-[Highlight] @max-compact:flex-row @max-compact:flex-wrap @max-compact:items-center @max-compact:bg-transparent @max-compact:px-0 @max-compact:py-3",
        className,
      )}
      {...props}
    />
  );
}

/** The selecting part of a card: pass `aria-pressed`. Its children lay out the glyph, the name and the count; its click area covers the whole card. */
function KindCardSelect({ className, ...props }: React.ComponentProps<"button">) {
  return (
    <button
      data-slot="kind-card-select"
      type="button"
      className={cn(
        "flex min-w-0 items-center gap-2 text-left text-ui outline-none after:absolute after:inset-0 after:rounded-xl after:content-[''] focus-visible:after:ring-2 focus-visible:after:ring-ring disabled:opacity-60 @max-compact:flex-1",
        className,
      )}
      {...props}
    />
  );
}

type KindCardBarProps = Omit<React.ComponentProps<"span">, "children"> & {
  /** How much is saved, out of `max`. */
  value: number;
  max: number;
};

/** How much of a kind is saved, as a track and a fill. Decorative: the same numbers are written in text. */
function KindCardBar({ value, max, className, ...props }: KindCardBarProps) {
  const share = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0;
  return (
    <span
      data-slot="kind-card-bar"
      aria-hidden="true"
      className={cn(
        "block h-1.5 overflow-hidden rounded-bar bg-ink-5 forced-colors:border forced-colors:border-[CanvasText] @max-compact:hidden",
        className,
      )}
      {...props}
    >
      <span
        className="block h-full rounded-bar bg-ink-2 forced-colors:bg-[CanvasText]"
        style={{ width: `${share * 100}%` }}
      />
    </span>
  );
}

/** Where a kind is saved to, with the control that changes it. */
function KindCardDestination({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="kind-card-destination"
      className={cn(
        "flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5 text-caption text-muted-foreground @max-compact:justify-end [&_button]:relative",
        className,
      )}
      {...props}
    />
  );
}

export { KindCard, KindCardBar, KindCardDestination, KindCardSelect };
