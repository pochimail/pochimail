import { ObjectIcon, type ObjectName, objectWorld } from "@pochimail/ui/illustrations/object-icon";
import { cn } from "@pochimail/ui/lib/utils";
import * as React from "react";

const LOOKS = {
  panel: {
    root: "grid grid-cols-[auto_minmax(0,1fr)] items-center gap-4 bg-[color-mix(in_srgb,var(--u-wall)_70%,var(--card))] px-4.5 py-4 forced-colors:border",
    object: "w-14",
    text: "gap-0.5",
    title: "text-body font-semibold",
    description: "text-caption",
    actions: "mt-1",
  },
  page: {
    root: "flex flex-col items-center gap-4 px-6 py-8 text-center",
    object: "w-30",
    text: "items-center gap-2",
    title: "font-display text-heading leading-heading font-title text-balance",
    description: "max-w-115 text-ui leading-normal",
    actions: "mt-2 justify-center",
  },
} as const;

const EmptyStateContext = React.createContext<{ titleId: string; look: keyof typeof LOOKS }>({
  titleId: "",
  look: "page",
});

type EmptyStateProps = React.ComponentProps<"section"> & {
  size?: keyof typeof LOOKS;
  object: ObjectName;
};

function EmptyState({ className, size = "page", object, children, ...props }: EmptyStateProps) {
  const titleId = React.useId();
  const look = LOOKS[size];
  return (
    <EmptyStateContext value={{ titleId, look: size }}>
      <section
        data-slot="empty-state"
        data-u={objectWorld(object)}
        aria-labelledby={titleId}
        className={cn("min-w-0 rounded-xl break-words", look.root, className)}
        {...props}
      >
        <ObjectIcon name={object} className={cn("forced-colors:hidden", look.object)} />
        <div className={cn("flex min-w-0 flex-col", look.text)}>{children}</div>
      </section>
    </EmptyStateContext>
  );
}

type EmptyStateTitleProps = React.ComponentProps<"h2">;

function EmptyStateTitle({ className, ...props }: EmptyStateTitleProps) {
  const { titleId, look } = React.use(EmptyStateContext);
  return <h2 id={titleId} className={cn("m-0", LOOKS[look].title, className)} {...props} />;
}

type EmptyStateDescriptionProps = React.ComponentProps<"p">;

function EmptyStateDescription({ className, ...props }: EmptyStateDescriptionProps) {
  const { look } = React.use(EmptyStateContext);
  return (
    <p className={cn("m-0 text-muted-foreground", LOOKS[look].description, className)} {...props} />
  );
}

type EmptyStateActionsProps = React.ComponentProps<"div">;

function EmptyStateActions({ className, ...props }: EmptyStateActionsProps) {
  const { look } = React.use(EmptyStateContext);
  return (
    <div
      className={cn("flex flex-wrap gap-1.5 empty:hidden", LOOKS[look].actions, className)}
      {...props}
    />
  );
}

export {
  EmptyState,
  EmptyStateActions,
  type EmptyStateActionsProps,
  EmptyStateDescription,
  type EmptyStateDescriptionProps,
  type EmptyStateProps,
  EmptyStateTitle,
  type EmptyStateTitleProps,
};
