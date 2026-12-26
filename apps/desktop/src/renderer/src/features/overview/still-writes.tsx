import { Button } from "@pochimail/ui/components/button";
import { MastheadActs, MastheadSay } from "@pochimail/ui/components/masthead";
import { PochiPresence } from "@pochimail/ui/components/pochi-presence";
import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";
import type { FollowedSender } from "#renderer/lib/use-followed-senders.ts";
import type { focusAfter } from "./sender-question.tsx";

export function StillWrites({
  sender,
  busy,
  onStop,
  focus,
  t,
}: {
  readonly sender: FollowedSender;
  readonly busy: boolean;
  readonly onStop: () => void;
  readonly focus: ReturnType<typeof focusAfter>;
  readonly t: T;
}) {
  return (
    <>
      <MastheadSay
        pochi={<PochiPresence state="idle" size="sm" />}
        lead={t("overview.stillWrites.detail")}
        {...focus}
      >
        {t("overview.stillWrites.title", { sender: sender.domain })}
      </MastheadSay>
      <MastheadActs>
        <Button variant="secondary" disabled={busy} onClick={onStop}>
          {t("overview.stillWrites.stop")}
        </Button>
      </MastheadActs>
    </>
  );
}
