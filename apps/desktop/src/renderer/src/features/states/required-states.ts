import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { type PageState, signedOutState } from "#renderer/lib/page-state.ts";

/** The banner of a page whose accounts all lost their sign-in. */
export function needsReconnectState(
  lost: {
    readonly name: string;
    readonly provider: string;
    readonly note?: string | undefined;
    readonly onReconnect: () => void;
    readonly onRemove: () => void;
  },
  t: T,
): PageState {
  return {
    ...signedOutState(lost, lost.onReconnect, t),
    detail: lost.note,
    secondary: { label: t("state.reconnect.remove"), run: lost.onRemove },
  };
}
