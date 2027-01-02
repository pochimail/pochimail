import { Icon } from "@pochimail/ui/components/icon";
import type { ReactNode } from "react";
import { brandOf } from "#providers/brands.ts";

export function ProviderIcon({ provider }: { provider: string }) {
  const { Badge } = brandOf(provider);
  return Badge === undefined ? (
    <span
      aria-hidden="true"
      className="inline-flex size-4 shrink-0"
      data-provider="generic"
      data-slot="provider-icon"
    >
      <Icon name="mail" className="size-4" />
    </span>
  ) : (
    <Badge />
  );
}

/** A line about one account, its address or a title naming it, led by the provider's logo. */
export function AccountAddress({
  provider,
  children,
}: {
  readonly provider: string;
  readonly children: ReactNode;
}) {
  return (
    <span className="inline-flex max-w-full items-center gap-1.5 align-bottom">
      <ProviderIcon provider={provider} />
      <span className="min-w-0 wrap-anywhere">{children}</span>
    </span>
  );
}
