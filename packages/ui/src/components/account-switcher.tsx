import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuTrigger,
} from "@pochimail/ui/components/dropdown-menu";
import { cn } from "@pochimail/ui/lib/utils";
import { CheckIcon } from "lucide-react";
import { DropdownMenu as DropdownMenuPrimitive } from "radix-ui";
import type * as React from "react";

const ALL_ACCOUNTS = "__all__";

const ACCOUNT_SWITCHER_TRIGGER =
  "flex min-h-9 min-w-0 items-center gap-2 rounded-md border border-border bg-card px-3 text-start text-ui font-medium shadow-(--lift) outline-hidden transition-[background-color,box-shadow,translate] duration-(--duration-press) ease-(--ease-out) hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50 active:translate-y-(--press-shift) active:shadow-none motion-reduce:transition-none @max-desktop:justify-center @max-desktop:px-0 @min-phone:@max-desktop:w-full [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-muted-foreground";

function AccountSwitcher({ ...props }: React.ComponentProps<typeof DropdownMenu>) {
  return <DropdownMenu {...props} />;
}

function AccountSwitcherTrigger({
  className,
  ...props
}: Omit<React.ComponentProps<"button">, "type">) {
  return (
    <DropdownMenuTrigger asChild>
      <button
        type="button"
        data-slot="account-switcher-trigger"
        className={cn(ACCOUNT_SWITCHER_TRIGGER, className)}
        {...props}
      />
    </DropdownMenuTrigger>
  );
}

function AccountSwitcherLabel({ className, ...props }: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="account-switcher-label"
      className={cn("min-w-0 flex-1 truncate @min-phone:@max-desktop:sr-only", className)}
      {...props}
    />
  );
}

function AccountSwitcherContent({
  className,
  ...props
}: React.ComponentProps<typeof DropdownMenuContent>) {
  return (
    <DropdownMenuContent
      data-slot="account-switcher-content"
      align="start"
      className={cn("min-w-56 rounded-xl p-2 shadow-(--float-shadow)", className)}
      {...props}
    />
  );
}

function AccountSwitcherGroup({ ...props }: React.ComponentProps<typeof DropdownMenuRadioGroup>) {
  return <DropdownMenuRadioGroup data-slot="account-switcher-group" {...props} />;
}

function AccountSwitcherItem({
  className,
  children,
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.RadioItem>) {
  return (
    <DropdownMenuPrimitive.RadioItem
      data-slot="account-switcher-item"
      className={cn(
        "flex cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-2 text-ui outline-hidden select-none focus:bg-accent data-[disabled]:pointer-events-none data-[disabled]:opacity-50 data-[state=checked]:bg-muted [&_svg]:shrink-0",
        className,
      )}
      {...props}
    >
      {children}
      <DropdownMenuPrimitive.ItemIndicator>
        <CheckIcon aria-hidden="true" className="size-4" />
      </DropdownMenuPrimitive.ItemIndicator>
    </DropdownMenuPrimitive.RadioItem>
  );
}

export {
  AccountSwitcher,
  AccountSwitcherContent,
  AccountSwitcherGroup,
  AccountSwitcherItem,
  AccountSwitcherLabel,
  AccountSwitcherTrigger,
  ALL_ACCOUNTS,
};
