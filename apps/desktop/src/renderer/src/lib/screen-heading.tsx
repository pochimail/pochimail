import { cn } from "@pochimail/ui/lib/utils";
import type { ComponentProps } from "react";

export const PAGE_TITLE_CLASS = "text-balance text-title leading-heading";

export const PAGE_MAIN_CLASS = "mx-auto flex w-full max-w-page flex-col gap-8 px-8 pt-8 pb-16";

export function SectionHeader({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      className={cn("flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1", className)}
      {...props}
    />
  );
}

export function SectionTitle({ className, ...props }: ComponentProps<"h2">) {
  return <h2 className={cn("text-section font-semibold", className)} {...props} />;
}

export function SectionNote({ className, ...props }: ComponentProps<"p">) {
  return <p className={cn("m-0 text-caption text-muted-foreground", className)} {...props} />;
}
