import { cn } from "@pochimail/ui/lib/utils";
import type * as React from "react";

/** One headline figure of the dashboard: `FigureLabel` first in the markup, `FigureValue` shown above it. */
export function Figure({ className, ...props }: React.ComponentProps<"div">) {
  return <div className={cn("flex min-w-32 flex-col gap-0.5", className)} {...props} />;
}

export function FigureLabel({ className, ...props }: React.ComponentProps<"dt">) {
  return <dt className={cn("text-ui text-muted-foreground", className)} {...props} />;
}

type FigureTone = "plain" | "pick";

const valueBase =
  "order-first m-0 font-display text-figure leading-none font-title tracking-title tabular-nums";

// A pick is sage text, always beside its words, never alone.
const valueTone: Record<FigureTone, string> = { plain: "", pick: "text-pick-ink" };

export function FigureValue({
  tone = "plain",
  className,
  ...props
}: React.ComponentProps<"dd"> & { tone?: FigureTone }) {
  return <dd className={cn(valueBase, valueTone[tone], className)} {...props} />;
}
