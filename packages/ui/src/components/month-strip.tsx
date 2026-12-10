import { cn } from "@pochimail/ui/lib/utils";
import { cva, type VariantProps } from "class-variance-authority";
import type * as React from "react";

function MonthStrip({ className, ...props }: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="month-strip"
      role="img"
      className={cn("grid grid-cols-12 items-center gap-1", className)}
      {...props}
    />
  );
}

const markVariants = cva("block h-2.5 min-w-1.5 rounded-bar", {
  variants: {
    state: {
      saved: "bg-ink-2 forced-colors:bg-[CanvasText]",
      missing: "border border-dashed border-ink-2 forced-colors:border-[CanvasText]",
      none: "bg-ink-5 forced-colors:border forced-colors:border-[GrayText]",
    },
  },
});

type MonthStripMarkProps = React.ComponentProps<"span"> &
  Required<VariantProps<typeof markVariants>>;

function MonthStripMark({ state, className, ...props }: MonthStripMarkProps) {
  const named = props["aria-label"] !== undefined;
  return (
    <span
      data-slot="month-strip-mark"
      data-state={state}
      role={named ? "img" : undefined}
      aria-hidden={named ? undefined : true}
      className={cn(markVariants({ state }), className)}
      {...props}
    />
  );
}

function MonthStripLabel({ className, ...props }: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="month-strip-label"
      aria-hidden="true"
      className={cn("text-center text-overline text-muted-foreground", className)}
      {...props}
    />
  );
}

export { MonthStrip, MonthStripLabel, MonthStripMark, type MonthStripMarkProps };
