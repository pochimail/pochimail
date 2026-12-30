import { cn } from "@pochimail/ui/lib/utils";
import type * as React from "react";

type LedgerRowProps = React.ComponentProps<"li">;

function LedgerRow({ className, children, ...props }: LedgerRowProps) {
  return (
    <li data-slot="ledger-row" className={cn("list-none", className)} {...props}>
      <div className="flex min-h-8 items-baseline gap-3 py-1.5 text-body">{children}</div>
    </li>
  );
}

type LedgerLabelProps = React.ComponentProps<"span">;

/** The row's name, with the dotted leader to what follows it. */
function LedgerLabel({ className, ...props }: LedgerLabelProps) {
  return (
    <>
      <span
        data-slot="ledger-label"
        className={cn("min-w-0 break-words font-medium", className)}
        {...props}
      />
      <span
        aria-hidden="true"
        data-slot="ledger-leader"
        className="min-w-4 flex-1 translate-y-[-3px] self-end border-b border-dotted border-foreground-tertiary"
      />
    </>
  );
}

type LedgerCountProps = React.ComponentProps<"span">;

function LedgerCount({ className, ...props }: LedgerCountProps) {
  return (
    <span data-slot="ledger-count" className={cn("shrink-0 tabular-nums", className)} {...props} />
  );
}

export {
  LedgerCount,
  type LedgerCountProps,
  LedgerLabel,
  type LedgerLabelProps,
  LedgerRow,
  type LedgerRowProps,
};
