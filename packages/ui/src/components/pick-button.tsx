import { Icon } from "@pochimail/ui/components/icon";
import { cn } from "@pochimail/ui/lib/utils";
import type * as React from "react";

/** The square that picks one sender of a list, above any click area of its row. */
function PickButton({
  pressed,
  className,
  ...props
}: Omit<React.ComponentProps<"button">, "children"> & {
  readonly pressed: boolean;
  readonly "aria-label": string;
}) {
  return (
    <button
      type="button"
      data-slot="pick-button"
      aria-pressed={pressed}
      className={cn(
        "relative z-10 flex size-5 shrink-0 items-center justify-center rounded-bar border border-ink-3",
        pressed && "border-pick bg-pick-soft text-pick-ink",
        className,
      )}
      {...props}
    >
      {pressed && <Icon name="check" className="size-3.5" />}
    </button>
  );
}

export { PickButton };
