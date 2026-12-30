import { Button } from "@pochimail/ui/components/button";
import { Monogram } from "@pochimail/ui/components/monogram";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useRef, useState } from "react";
import { SectionTitle } from "#renderer/lib/screen-heading.tsx";
import { StopSenderDialog } from "#renderer/lib/stop-sender-dialog.tsx";
import { type FollowedSender, useFollowedSenders } from "#renderer/lib/use-followed-senders.ts";

const REASONS = {
  stillWrites: "activity.senders.stillWrites",
  noUnsubscribe: "activity.senders.noUnsubscribe",
  failed: "activity.senders.failed",
} as const;

export function FollowedSenders({ account }: { readonly account: string | undefined }) {
  const t = useT();
  const { senders, busy, stop } = useFollowedSenders(account);
  const heading = useRef(null as HTMLHeadingElement | null);
  const [confirming, setConfirming] = useState((): FollowedSender | undefined => undefined);
  if (senders.length === 0) return null;
  return (
    <section aria-labelledby="followed-title" className="flex flex-col gap-2">
      <SectionTitle
        id="followed-title"
        ref={heading}
        tabIndex={-1}
        className="w-fit rounded-bar outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {t("activity.senders.title")}
      </SectionTitle>
      <ul className="m-0 flex list-none flex-col divide-y p-0">
        {senders.map((sender) => (
          <li
            key={`${sender.accountId}|${sender.senderHash}`}
            className="flex min-h-13 items-center gap-3 py-2"
          >
            <Monogram issuer={sender.domain} />
            <div className="flex min-w-0 flex-1 flex-col text-ui">
              <span className="truncate font-semibold">{sender.domain}</span>
              <span className="text-muted-foreground">{t(REASONS[sender.reason])}</span>
            </div>
            <Button
              variant="secondary"
              size="sm"
              disabled={busy}
              aria-label={t("activity.senders.stopLabel", { sender: sender.domain })}
              onClick={() => setConfirming(sender)}
            >
              {t("activity.senders.stop")}
            </Button>
          </li>
        ))}
      </ul>
      {confirming !== undefined && (
        <StopSenderDialog
          sender={confirming.domain}
          onCancel={() => setConfirming(undefined)}
          onConfirm={() => {
            setConfirming(undefined);
            stop(confirming, { onSuccess: () => heading.current?.focus() });
          }}
        />
      )}
    </section>
  );
}
