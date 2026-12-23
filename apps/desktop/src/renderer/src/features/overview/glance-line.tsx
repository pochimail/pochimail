import { cn } from "@pochimail/ui/lib/utils";
import { ChevronRight } from "lucide-react";
import type * as React from "react";

export type GlanceLineProps = React.ComponentProps<"ul">;

export function GlanceLine({ className, ...props }: GlanceLineProps) {
  return (
    <ul
      data-slot="glance-line"
      className={cn(
        "m-0 grid list-none grid-cols-2 border-y p-0 @tablet:auto-cols-fr @tablet:grid-flow-col @tablet:grid-cols-none",
        className,
      )}
      {...props}
    />
  );
}

export type GlanceItemProps = React.ComponentProps<"li">;

export function GlanceItem({ className, children, ...props }: GlanceItemProps) {
  return (
    <li
      data-slot="glance-item"
      className={cn(
        "group/glance relative flex min-w-0 items-start gap-2 border-border px-4 py-3 even:border-l max-@tablet:nth-[n+3]:border-t max-@tablet:odd:last:col-span-2 @tablet:not-first:border-l",
        "has-[a,button]:cursor-pointer has-[a,button]:hover:bg-accent has-focus-visible:ring-2 has-focus-visible:ring-ring",
        "[&_:is(a,button)]:block [&_button]:w-full [&_button]:text-left [&_:is(a,button)]:outline-none [&_:is(a,button)]:after:absolute [&_:is(a,button)]:after:inset-0 [&_:is(a,button)]:after:content-['']",
        className,
      )}
      {...props}
    >
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">{children}</div>
      <ChevronRight
        aria-hidden="true"
        className="mt-1.5 hidden size-4 shrink-0 text-muted-foreground group-has-[a,button]/glance:block"
      />
    </li>
  );
}

export function GlanceValue({ className, ...props }: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="glance-value"
      className={cn(
        "block truncate font-display text-title-sm leading-none font-title tracking-title tabular-nums",
        className,
      )}
      {...props}
    />
  );
}

export function GlanceCaption({ className, ...props }: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="glance-caption"
      className={cn("block text-caption break-words text-muted-foreground", className)}
      {...props}
    />
  );
}
