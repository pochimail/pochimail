import { RadioGroup } from "@pochimail/ui/components/radio-group";
import { cn } from "@pochimail/ui/lib/utils";
import { RadioGroup as RadioGroupPrimitive } from "radix-ui";
import type * as React from "react";

function PillRadioGroup({ className, ...props }: React.ComponentProps<typeof RadioGroup>) {
  return (
    <RadioGroup
      data-slot="pill-radio-group"
      className={cn("flex flex-wrap gap-2", className)}
      {...props}
    />
  );
}

function PillRadioGroupItem({
  className,
  ...props
}: React.ComponentProps<typeof RadioGroupPrimitive.Item>) {
  return (
    <RadioGroupPrimitive.Item
      data-slot="pill-radio-group-item"
      className={cn(
        "inline-flex min-h-8 items-center justify-center rounded-full border border-foreground-tertiary px-4 text-ui font-medium whitespace-nowrap outline-none shadow-(--lift) transition-[color,background-color,border-color,box-shadow,translate] duration-(--duration-press) ease-(--ease-out) hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background active:translate-y-(--press-shift) active:shadow-none disabled:cursor-not-allowed disabled:opacity-50 disabled:shadow-none data-[state=checked]:border-primary data-[state=checked]:bg-primary data-[state=checked]:text-primary-foreground data-[state=checked]:shadow-[0_var(--edge)_0_var(--edge-color-strong)] data-[state=checked]:active:shadow-none motion-reduce:transition-none",
        className,
      )}
      {...props}
    />
  );
}

export { PillRadioGroup, PillRadioGroupItem };
