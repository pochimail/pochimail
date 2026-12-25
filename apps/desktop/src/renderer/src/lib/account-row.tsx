import { Icon } from "@pochimail/ui/components/icon";
import { cn } from "@pochimail/ui/lib/utils";
import type { ComponentProps, ReactNode } from "react";
import { ProviderIcon } from "#renderer/lib/provider-icon.tsx";

export function AccountRow({ className, ...props }: ComponentProps<"li">) {
  return (
    <li
      className={cn(
        "grid grid-cols-[2.125rem_minmax(0,1fr)_auto] items-center gap-x-3.5 gap-y-2 border-t border-border py-2.5 first:border-t-0",
        className,
      )}
      {...props}
    />
  );
}

export function SignedOutRow({ className, ...props }: ComponentProps<"li">) {
  return (
    <AccountRow
      className={cn(
        "my-1.5 rounded-xl border-[1.5px] border-dashed border-ink-3 px-3 first:border-t-[1.5px] [&+li]:border-t-0",
        className,
      )}
      {...props}
    />
  );
}

export function AccountGlyph({ provider }: { provider: string }) {
  return (
    <span
      aria-hidden="true"
      className="grid size-8.5 place-items-center rounded-lg bg-ink-5 [&_svg]:size-4"
    >
      <ProviderIcon provider={provider} />
    </span>
  );
}

export function SignedOutGlyph() {
  return (
    <span
      aria-hidden="true"
      className="grid size-8.5 place-items-center rounded-lg border-[1.5px] border-dashed border-ink-2"
    >
      <Icon name="warn" />
    </span>
  );
}

export function AccountText({ address, children }: { address: string; children?: ReactNode }) {
  return (
    <span className="flex min-w-0 flex-col">
      <span title={address} className="truncate text-body font-semibold">
        {address}
      </span>
      {children === undefined ? null : (
        <span className="text-ui break-words text-muted-foreground">{children}</span>
      )}
    </span>
  );
}

export function AccountActions({ className, ...props }: ComponentProps<"span">) {
  return (
    <span
      className={cn(
        "flex flex-wrap items-center justify-end gap-2 @max-compact:col-start-2 @max-compact:col-end-4 @max-compact:justify-start",
        className,
      )}
      {...props}
    />
  );
}
