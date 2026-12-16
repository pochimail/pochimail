import { Checkbox } from "@pochimail/ui/components/checkbox";
import { cn } from "@pochimail/ui/lib/utils";
import * as React from "react";

type CheckboxCardProps = Omit<React.ComponentProps<typeof Checkbox>, "children" | "title"> & {
  title: React.ReactNode;
  description?: React.ReactNode;
};

function CheckboxCard({ className, title, description, id, ...props }: CheckboxCardProps) {
  const uid = React.useId();
  const checkboxId = id ?? uid;
  const titleId = `${checkboxId}-title`;
  const descriptionId = `${checkboxId}-description`;

  return (
    <label
      data-slot="checkbox-card"
      htmlFor={checkboxId}
      className={cn(
        "flex min-w-0 items-start gap-3 rounded-xl bg-card p-4 text-left shadow-(--lift) inset-ring inset-ring-border outline-primary transition-[box-shadow,translate] duration-(--duration-press) ease-(--ease-out) has-[:enabled]:active:translate-y-(--press-shift) has-[:enabled]:active:shadow-none has-[[data-state=checked]]:outline-2 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring has-[:focus-visible]:ring-offset-2 has-[:focus-visible]:ring-offset-background has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-50 has-[:disabled]:shadow-none motion-reduce:transition-none",
        className,
      )}
    >
      <Checkbox
        id={checkboxId}
        aria-labelledby={titleId}
        aria-describedby={description ? descriptionId : undefined}
        className="mt-0.5 size-5 rounded-md"
        {...props}
      />
      <span className="flex min-w-0 flex-col gap-1">
        <span id={titleId} className="text-body font-semibold break-words">
          {title}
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

export { CheckboxCard, type CheckboxCardProps };
