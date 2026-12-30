import { cn } from "@pochimail/ui/lib/utils";
import type { ComponentProps } from "react";

export function Shelf({ className, ...props }: ComponentProps<"section">) {
  return <section className={cn("flex min-w-0 flex-col gap-2", className)} {...props} />;
}

export function ShelfLedge({ className, ...props }: ComponentProps<"ul">) {
  return (
    <ul
      className={cn(
        "m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(min(100%,13rem),1fr))] gap-2.5 rounded-xs border-b-6 border-ink-4 px-2.5 py-0",
        className,
      )}
      {...props}
    />
  );
}
