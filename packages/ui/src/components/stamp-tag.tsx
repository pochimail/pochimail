import { Icon } from "@pochimail/ui/components/icon";
import { cn } from "@pochimail/ui/lib/utils";
import type * as React from "react";

type StampTagProps = React.ComponentProps<"span">;

function StampTag({ className, children, ...props }: StampTagProps) {
  return (
    <span
      data-slot="stamp-tag"
      className={cn(
        "stamp-perforation inline-flex items-center gap-1.25 bg-pick-ink py-0.5 pr-2.25 pl-1.75 text-overline font-semibold whitespace-nowrap text-card forced-colors:border",
        className,
      )}
      {...props}
    >
      <Icon name="stamp" />
      {children}
    </span>
  );
}

export { StampTag, type StampTagProps };
