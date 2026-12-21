import { cn } from "@pochimail/ui/lib/utils";
import type * as React from "react";

function DocPreview({ className, ...props }: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="doc-preview"
      aria-hidden="true"
      className={cn(
        "relative inline-block aspect-3/4 w-14 shrink-0 overflow-hidden rounded-md border border-border bg-ink-5 shadow-sm forced-colors:border-[CanvasText] [&_img]:size-full [&_img]:object-cover [&_img]:object-top [&_img]:grayscale",
        className,
      )}
      {...props}
    />
  );
}

export { DocPreview };
