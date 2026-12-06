import { cn } from "@pochimail/ui/lib/utils";
import type * as React from "react";

/** A sidebar item's "+n" in sage beside its count: what came in since the last check. Rises in once; hidden below 960px with the count. */
function SidebarMenuNew({ className, ...props }: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="sidebar-menu-new"
      className={cn(
        "shrink-0 animate-finding-in rounded-full bg-pick-soft px-1.5 text-caption font-medium text-pick-ink tabular-nums @max-desktop:hidden",
        className,
      )}
      {...props}
    />
  );
}

export { SidebarMenuNew };
