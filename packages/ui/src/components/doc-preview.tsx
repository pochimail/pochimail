import { cn } from "@pochimail/ui/lib/utils";
import type * as React from "react";

/** The frame of a real first page, made on this device: a paper-shaped box that keeps the page in greyscale. The page is its child (an image). Decorative: the row it sits in carries the words. */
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

/** Pages piled behind one preview or placeholder, for an issuer with more than one document. Decorative. */
function DocPreviewStack({ className, children, ...props }: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="doc-preview-stack"
      aria-hidden="true"
      className={cn(
        "relative inline-block shrink-0 before:absolute before:inset-0 before:-z-10 before:translate-x-1.5 before:-translate-y-1 before:rounded-md before:border before:border-border before:bg-card after:absolute after:inset-0 after:-z-20 after:translate-x-3 after:-translate-y-2 after:rounded-md after:border after:border-border after:bg-card forced-colors:before:border-[CanvasText] forced-colors:after:border-[CanvasText]",
        className,
      )}
      {...props}
    >
      {children}
    </span>
  );
}

export { DocPreview, DocPreviewStack };
