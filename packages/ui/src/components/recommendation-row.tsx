import { Button } from "@pochimail/ui/components/button";
import { MOTION, MOTION_FADE_EASE, transition } from "@pochimail/ui/lib/motion";
import { cn } from "@pochimail/ui/lib/utils";
import type * as React from "react";

type RecommendationRowProps = Omit<React.ComponentProps<"li">, "children"> & {
  icon: React.ReactNode;
  sentence: React.ReactNode;
  reason?: React.ReactNode;
  size?: string;
  onReview?: () => void;
  reviewLabel: string;
  folded?: boolean;
};

function RecommendationRow({
  className,
  icon,
  sentence,
  reason,
  size,
  onReview,
  reviewLabel,
  folded = false,
  style,
  ...props
}: RecommendationRowProps) {
  return (
    <li
      data-slot="recommendation-row"
      data-folded={folded ? "true" : undefined}
      style={{
        transition: transition(
          { property: "height", ms: MOTION.rowFoldMs },
          { property: "padding-block", ms: MOTION.rowFoldMs },
          { property: "opacity", ms: MOTION.rowFadeMs, ease: MOTION_FADE_EASE },
        ),
        ...style,
      }}
      inert={folded}
      aria-hidden={folded ? true : undefined}
      className={cn(
        "h-auto overflow-hidden [interpolate-size:allow-keywords]",
        "@container grid list-none grid-cols-[34px_minmax(0,1fr)_auto] items-center gap-x-3.5 gap-y-1 py-3.5",
        size
          ? "@phone:grid-cols-[34px_minmax(0,1fr)_auto_auto]"
          : "@phone:grid-cols-[34px_minmax(0,1fr)_auto]",
        className,
        folded && "h-0 py-0 opacity-0",
      )}
      {...props}
    >
      <span
        aria-hidden="true"
        className="row-span-2 grid size-8.5 place-items-center rounded-md bg-ink-5 text-foreground @phone:row-span-1 [&_svg]:size-4"
      >
        {icon}
      </span>
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="break-words text-body font-medium">{sentence}</span>
        {reason ? (
          <span className="break-words text-caption text-muted-foreground">{reason}</span>
        ) : null}
      </span>
      {size ? (
        <span
          data-slot="recommendation-size"
          className="col-start-2 row-start-2 text-ui whitespace-nowrap text-muted-foreground tabular-nums @phone:col-start-auto @phone:row-start-auto"
        >
          {size}
        </span>
      ) : null}
      <Button
        variant="secondary"
        size="sm"
        data-slot="recommendation-review"
        className="col-start-3 row-start-1 @phone:col-start-auto @phone:row-start-auto"
        onClick={onReview}
      >
        {reviewLabel}
      </Button>
    </li>
  );
}

export { RecommendationRow, type RecommendationRowProps };
