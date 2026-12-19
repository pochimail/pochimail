import { Button } from "@pochimail/ui/components/button";
import { ObjectIcon, type ObjectName, objectWorld } from "@pochimail/ui/illustrations/object-icon";
import { cn } from "@pochimail/ui/lib/utils";
import * as React from "react";

type StateAction = { label: string; onClick: () => void };

const LOOKS = {
  panel: {
    root: "grid grid-cols-[auto_minmax(0,1fr)] items-center gap-4 bg-[color-mix(in_srgb,var(--u-wall)_70%,var(--card))] px-4.5 py-4 forced-colors:border",
    object: "w-14",
    text: "gap-0.5",
    title: "text-body font-semibold",
    description: "text-caption",
    actions: "mt-1",
    action: { variant: "link", size: "sm", className: "min-h-0 px-0" },
  },
  page: {
    root: "flex flex-col items-center gap-4 px-6 py-8 text-center",
    object: "w-30",
    text: "items-center gap-2",
    title: "font-display text-heading leading-heading font-title text-balance",
    description: "max-w-115 text-ui leading-normal",
    actions: "mt-2 justify-center",
    action: { variant: "primary", size: "default", className: undefined },
  },
} as const;

type EmptyStateProps = Omit<React.ComponentProps<"section">, "title" | "children"> & {
  size?: keyof typeof LOOKS;
  object: ObjectName;
  title: React.ReactNode;
  description?: React.ReactNode;
  action?: StateAction | undefined;
  secondaryAction?: StateAction;
};

function EmptyState({
  className,
  size = "page",
  object,
  title,
  description,
  action,
  secondaryAction,
  ...props
}: EmptyStateProps) {
  const titleId = React.useId();
  const look = LOOKS[size];
  return (
    <section
      data-slot="empty-state"
      data-u={objectWorld(object)}
      aria-labelledby={titleId}
      className={cn("min-w-0 rounded-xl break-words", look.root, className)}
      {...props}
    >
      <ObjectIcon name={object} className={cn("forced-colors:hidden", look.object)} />
      <div className={cn("flex min-w-0 flex-col", look.text)}>
        <h2 id={titleId} className={cn("m-0", look.title)}>
          {title}
        </h2>
        {description ? (
          <p className={cn("m-0 text-muted-foreground", look.description)}>{description}</p>
        ) : null}
        <div className={cn("flex flex-wrap gap-1.5 empty:hidden", look.actions)}>
          {action ? (
            <Button data-slot="empty-state-action" {...look.action} onClick={action.onClick}>
              {action.label}
            </Button>
          ) : null}
          {secondaryAction ? (
            <Button
              data-slot="empty-state-secondary"
              variant="ghost"
              className="text-muted-foreground"
              onClick={secondaryAction.onClick}
            >
              {secondaryAction.label}
            </Button>
          ) : null}
        </div>
      </div>
    </section>
  );
}

export { EmptyState, type EmptyStateProps, type StateAction };
