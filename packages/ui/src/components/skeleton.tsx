import { useLoopsEnabled } from "@pochimail/ui/hooks/use-motion";
import { cn } from "@pochimail/ui/lib/utils";
import type * as React from "react";

function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  const loops = useLoopsEnabled();
  return (
    <div
      data-slot="skeleton"
      data-shimmer={loops ? "" : undefined}
      className={cn("rounded-md bg-muted", loops && "animate-skeleton-shimmer", className)}
      {...props}
    />
  );
}

export { Skeleton };
