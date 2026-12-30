import { cn, ROW_ACTION } from "@pochimail/ui/lib/utils";
import type { ComponentProps } from "react";

export function ConnectionCard({ className, ...props }: ComponentProps<"li">) {
  return (
    <li
      className={cn(
        "relative flex min-h-18 min-w-0 flex-col rounded-t-xl border border-b-0 bg-card px-3.5 py-3 shadow-(--lift) hover:bg-accent",
        className,
      )}
      {...props}
    />
  );
}

export function ConnectionCardName({ className, children, ...props }: ComponentProps<"button">) {
  return (
    <button
      type="button"
      aria-haspopup="dialog"
      className={cn("min-w-0 text-left text-body font-semibold", ROW_ACTION, className)}
      {...props}
    >
      <span className="block truncate">{children}</span>
    </button>
  );
}

export function ConnectionCardLine({ className, ...props }: ComponentProps<"span">) {
  return <span className={cn("text-caption text-muted-foreground", className)} {...props} />;
}

export function ConnectionCardMark({ className, ...props }: ComponentProps<"span">) {
  return <span className={cn("mt-1 text-caption font-medium", className)} {...props} />;
}
