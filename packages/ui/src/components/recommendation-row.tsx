import { Icon } from "@pochimail/ui/components/icon";
import { cn, ROW_ACTION } from "@pochimail/ui/lib/utils";
import type * as React from "react";

type RecommendationRowProps = React.ComponentProps<"li">;

function RecommendationRow({ className, ...props }: RecommendationRowProps) {
  return (
    <li
      data-slot="recommendation-row"
      className={cn(
        "@container relative grid list-none grid-cols-[34px_minmax(0,1fr)_auto] items-center gap-x-3.5 gap-y-1 -mx-2 px-2 py-3.5 hover:bg-accent",
        className,
      )}
      {...props}
    />
  );
}

type RecommendationIconProps = React.ComponentProps<"span">;

function RecommendationIcon({ className, ...props }: RecommendationIconProps) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "grid size-8.5 place-items-center rounded-md bg-ink-5 text-foreground [&_svg]:size-4",
        className,
      )}
      {...props}
    />
  );
}

type RecommendationContentProps = React.ComponentProps<"span">;

function RecommendationContent({ className, ...props }: RecommendationContentProps) {
  return <span className={cn("flex min-w-0 flex-col gap-0.5", className)} {...props} />;
}

type RecommendationTitleProps = React.ComponentProps<"span">;

function RecommendationTitle({ className, ...props }: RecommendationTitleProps) {
  return <span className={cn("break-words text-body font-medium", className)} {...props} />;
}

type RecommendationDescriptionProps = React.ComponentProps<"span">;

function RecommendationDescription({ className, ...props }: RecommendationDescriptionProps) {
  return (
    <span className={cn("break-words text-caption text-muted-foreground", className)} {...props} />
  );
}

type RecommendationActionProps = Omit<React.ComponentProps<"button">, "type">;

function RecommendationAction({ className, children, ...props }: RecommendationActionProps) {
  return (
    <button
      type="button"
      data-slot="recommendation-review"
      className={cn(
        "flex items-center gap-1 justify-self-end text-ui font-semibold @max-sm:col-start-2 @max-sm:justify-self-start",
        ROW_ACTION,
        className,
      )}
      {...props}
    >
      {children}
      <Icon name="chev" className="size-4" />
    </button>
  );
}

export {
  RecommendationAction,
  type RecommendationActionProps,
  RecommendationContent,
  type RecommendationContentProps,
  RecommendationDescription,
  type RecommendationDescriptionProps,
  RecommendationIcon,
  type RecommendationIconProps,
  RecommendationRow,
  type RecommendationRowProps,
  RecommendationTitle,
  type RecommendationTitleProps,
};
