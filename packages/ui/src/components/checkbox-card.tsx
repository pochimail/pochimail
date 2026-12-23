import { Checkbox } from "@pochimail/ui/components/checkbox";
import { cn } from "@pochimail/ui/lib/utils";
import * as React from "react";

type CheckboxCardProps = Omit<React.ComponentProps<typeof Checkbox>, "children" | "title"> & {
  title: React.ReactNode;
  description?: React.ReactNode;
  icon?: React.ReactNode;
};

function CheckboxCard({ className, title, description, icon, id, ...props }: CheckboxCardProps) {
  const uid = React.useId();
  const checkboxId = id ?? uid;
  const titleId = `${checkboxId}-title`;
  const descriptionId = `${checkboxId}-description`;

  return (
    <label
      data-slot="checkbox-card"
      htmlFor={checkboxId}
      className={cn(
        "group/card flex min-w-0 cursor-pointer items-center gap-3.5 rounded-xl bg-card px-4 py-3 text-left shadow-(--lift) inset-ring inset-ring-border transition-[background-color,box-shadow,translate] duration-(--duration-press) ease-(--ease-out) hover:bg-muted has-[:enabled]:active:translate-y-(--press-shift) has-[:enabled]:active:shadow-none has-[[data-state=checked]]:inset-ring-foreground has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring has-[:focus-visible]:ring-offset-2 has-[:focus-visible]:ring-offset-background has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-50 has-[:disabled]:shadow-none motion-reduce:transition-none forced-colors:border",
        className,
      )}
    >
      {icon === undefined ? null : (
        <span
          aria-hidden="true"
          className="grid size-8.5 shrink-0 place-items-center rounded-md bg-ink-5 text-foreground group-has-[[data-state=checked]]/card:bg-pick-soft group-has-[[data-state=checked]]/card:text-pick-ink [&_svg]:size-4"
        >
          {icon}
        </span>
      )}
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span id={titleId} className="text-body font-semibold break-words">
          {title}
        </span>
        {description ? (
          <span
            id={descriptionId}
            className="text-caption leading-snug break-words text-muted-foreground"
          >
            {description}
          </span>
        ) : null}
      </span>
      <Checkbox
        id={checkboxId}
        aria-labelledby={titleId}
        aria-describedby={description ? descriptionId : undefined}
        className="size-4.5 border-[1.5px] data-[state=checked]:border-pick-ink data-[state=checked]:bg-pick-ink data-[state=checked]:text-card dark:data-[state=checked]:bg-pick-ink"
        {...props}
      />
    </label>
  );
}

export { CheckboxCard, type CheckboxCardProps };
