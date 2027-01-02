import { Button } from "@pochimail/ui/components/button";
import { MastheadActs } from "@pochimail/ui/components/masthead";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { signInAgainLabel } from "#renderer/lib/page-state.ts";
import { PochiVoice } from "#renderer/lib/pochi-voice.tsx";

/** The banner of a page whose accounts all lost their sign-in. */
function NeedsReconnectState({
  name,
  provider,
  note,
  onAction,
  onSecondary,
}: {
  readonly name: string;
  readonly provider: string;
  readonly note?: string | undefined;
  readonly onAction: () => void;
  readonly onSecondary: () => void;
}) {
  const t = useT();
  return (
    <>
      <PochiVoice
        pose="signedOut"
        title={t("overview.mast.signedOut.title", { name })}
        detail={note}
      />
      <MastheadActs>
        <Button onClick={onAction}>{signInAgainLabel(provider, t)}</Button>
        <Button variant="ghost" className="text-muted-foreground" onClick={onSecondary}>
          {t("state.reconnect.remove")}
        </Button>
      </MastheadActs>
    </>
  );
}

export { NeedsReconnectState };
