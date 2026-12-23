import { RadioGroupItem } from "@pochimail/ui/components/radio-group";
import { cn } from "@pochimail/ui/lib/utils";
import * as React from "react";

type RadioCardProps = Omit<React.ComponentProps<typeof RadioGroupItem>, "children" | "title"> & {
  title: React.ReactNode;
  description?: React.ReactNode;
  badge?: React.ReactNode;
};

function RadioCard({ className, title, description, badge, id, ...props }: RadioCardProps) {
  const uid = React.useId();
  const radioId = id ?? uid;
  const titleId = `${radioId}-title`;
  const descriptionId = `${radioId}-description`;

  return (
    <label
      data-slot="radio-card"
      htmlFor={radioId}
      className={cn(
        "flex min-w-0 items-center gap-3 rounded-xl bg-card py-3 pr-4 pl-4 text-left shadow-(--lift) inset-ring inset-ring-border outline-primary transition-[box-shadow,translate] duration-(--duration-press) ease-(--ease-out) has-[:enabled]:active:translate-y-(--press-shift) has-[:enabled]:active:shadow-none has-[[data-state=checked]]:outline-2 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring has-[:focus-visible]:ring-offset-2 has-[:focus-visible]:ring-offset-background has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-50 has-[:disabled]:shadow-none motion-reduce:transition-none",
        className,
      )}
    >
      <RadioGroupItem
        id={radioId}
        aria-labelledby={titleId}
        aria-describedby={description ? descriptionId : undefined}
        className="size-5"
        {...props}
      />
      <span className="flex min-w-0 flex-col gap-1">
        <span className="flex flex-wrap items-center gap-2 text-body font-semibold">
          <span id={titleId} className="break-words">
            {title}
          </span>
          {badge ? (
            <span
              data-slot="radio-card-badge"
              className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-foreground"
            >
              {badge}
            </span>
          ) : null}
        </span>
        {description ? (
          <span
            id={descriptionId}
            className="text-ui leading-snug break-words text-muted-foreground"
          >
            {description}
          </span>
        ) : null}
      </span>
    </label>
  );
}

export { RadioCard, type RadioCardProps };
