import { useMotionEnabled } from "@pochimail/ui/hooks/use-motion";
import { cn } from "@pochimail/ui/lib/utils";
import type * as React from "react";

function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  const motion = useMotionEnabled();
  return (
    <div
      data-slot="skeleton"
      data-shimmer={motion ? "" : undefined}
      className={cn("rounded-md bg-muted", motion && "animate-skeleton-shimmer", className)}
      {...props}
    />
  );
}

export { Skeleton };
