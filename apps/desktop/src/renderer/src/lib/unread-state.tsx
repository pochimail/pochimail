import { EmptyState, EmptyStateTitle } from "@pochimail/ui/components/empty-state";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import type { ObjectName } from "@pochimail/ui/illustrations/object-icon";

/** The body of a page with nothing to show until the mail can be read; the banner says why. */
export function UnreadState({ object }: { readonly object: ObjectName }) {
  const t = useT();
  return (
    <EmptyState object={object}>
      <EmptyStateTitle>{t("state.unread.body")}</EmptyStateTitle>
    </EmptyState>
  );
}
