import { cn } from "@pochimail/ui/lib/utils";
import { cva, type VariantProps } from "class-variance-authority";
import { Slot } from "radix-ui";
import type * as React from "react";

const hitArea =
  "relative after:absolute after:top-1/2 after:left-1/2 after:h-8 after:w-full after:min-w-8 after:-translate-x-1/2 after:-translate-y-1/2 after:content-['']";

const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 rounded-lg text-ui font-medium whitespace-nowrap outline-none transition-[color,background-color,border-color,box-shadow,translate] duration-(--duration-press) ease-(--ease-out) focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50 motion-reduce:transition-none [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'],[data-slot=icon])]:size-4",
  {
    variants: {
      variant: {
        primary:
          "bg-primary text-primary-foreground shadow-[0_var(--edge)_0_var(--edge-color-strong)] hover:bg-primary/90",
        pick: "bg-pick-ink text-card shadow-[0_var(--edge)_0_color-mix(in_srgb,var(--edge-color-strong)_35%,var(--pick-ink))] hover:bg-pick-ink/90 forced-colors:border forced-colors:border-[ButtonText]",
        secondary: "border border-border bg-card text-foreground shadow-(--lift) hover:bg-accent",
        ghost: "text-foreground hover:bg-accent",
        destructive:
          "bg-destructive text-background shadow-[0_var(--edge)_0_color-mix(in_srgb,var(--edge-color-strong)_35%,var(--destructive))] hover:bg-destructive/90",
        link: "text-foreground underline underline-offset-4 hover:text-muted-foreground",
      },
      size: {
        default: "min-h-9 px-3.5",
        sm: `${hitArea} min-h-7.5 gap-1.5 rounded-md px-2.5 text-caption`,
        lg: "min-h-11 px-5 text-body",
        icon: `${hitArea} size-7.5 rounded-md`,
      },
    },
    compoundVariants: [
      {
        variant: ["primary", "pick", "secondary", "destructive"],
        class:
          "active:translate-y-(--press-shift) active:shadow-none disabled:shadow-none aria-disabled:shadow-none",
      },
    ],
    defaultVariants: {
      variant: "primary",
      size: "default",
    },
  },
);

type ButtonProps = React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean;
  };

function Button({
  className,
  variant = "primary",
  size = "default",
  asChild = false,
  ...props
}: ButtonProps) {
  const Comp = asChild ? Slot.Root : "button";

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  );
}

export { Button, type ButtonProps, buttonVariants };
