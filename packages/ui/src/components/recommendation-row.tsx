import { Button } from "@pochimail/ui/components/button";
import { cn } from "@pochimail/ui/lib/utils";
import type * as React from "react";

type RecommendationRowProps = Omit<React.ComponentProps<"li">, "children"> & {
  icon: React.ReactNode;
  sentence: React.ReactNode;
  reason?: React.ReactNode;
  size?: string;
  onReview?: () => void;
  reviewLabel: string;
};

function RecommendationRow({
  className,
  icon,
  sentence,
  reason,
  size,
  onReview,
  reviewLabel,
  ...props
}: RecommendationRowProps) {
  return (
    <li
      data-slot="recommendation-row"
      className={cn(
        "@container grid list-none grid-cols-[34px_minmax(0,1fr)_auto] items-center gap-x-3.5 gap-y-1 py-3.5",
        size
          ? "@phone:grid-cols-[34px_minmax(0,1fr)_auto_auto]"
          : "@phone:grid-cols-[34px_minmax(0,1fr)_auto]",
        className,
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
