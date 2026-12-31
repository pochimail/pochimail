import { Icon } from "@pochimail/ui/components/icon";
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
