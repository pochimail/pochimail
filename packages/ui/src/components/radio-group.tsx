import { cn } from "@pochimail/ui/lib/utils";
import { RadioGroup as RadioGroupPrimitive } from "radix-ui";
import type * as React from "react";

function SegmentedRadioGroup({
  className,
  ...props
}: React.ComponentProps<typeof RadioGroupPrimitive.Root>) {
  return (
    <RadioGroupPrimitive.Root
      data-slot="segmented-radio-group"
      className={cn("flex shrink-0 gap-0.5 rounded-md bg-muted p-0.75", className)}
      {...props}
    />
  );
}

function SegmentedRadioItem({
  className,
  children,
  ...props
}: React.ComponentProps<typeof RadioGroupPrimitive.Item>) {
  return (
    <RadioGroupPrimitive.Item
      data-slot="segmented-radio-item"
      className={cn(
        "inline-flex h-7.5 items-center justify-center rounded-md border-0 px-3 text-caption font-medium whitespace-nowrap text-muted-foreground outline-none transition-[color,background-color,box-shadow] duration-(--duration-press) ease-(--ease-out) hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background active:bg-secondary data-[state=checked]:bg-card data-[state=checked]:text-foreground data-[state=checked]:shadow-(--lift) motion-reduce:transition-none",
        className,
      )}
      {...props}
    >
      {children}
    </RadioGroupPrimitive.Item>
  );
}

export { SegmentedRadioGroup, SegmentedRadioItem };
