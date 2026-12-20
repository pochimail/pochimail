import { NextUp, NextUpNow, NextUpStep } from "@pochimail/ui/components/next-up";
import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";

export function AfterAMove({ t }: { readonly t: T }) {
  return (
    <NextUp title={t("cleanup.next.move")}>
      <NextUpStep
        object="ledger"
        title={t("cleanup.next.move.activity")}
        description={t("cleanup.next.move.activity.detail")}
      />
      <NextUpStep
        object="tray"
        title={t("cleanup.next.move.inbox")}
        description={t("cleanup.next.move.inbox.detail")}
      />
      <NextUpStep
        object="pigeonholes"
        title={t("cleanup.next.move.later")}
        description={t("cleanup.next.move.later.detail")}
      />
    </NextUp>
  );
}

export function WhenTheReadEnds({ t }: { readonly t: T }) {
  return (
    <NextUp title={t("cleanup.next.read")}>
      <NextUpStep
        object="pigeonholes"
        state="now"
        title={
          <>
            {t("cleanup.next.read.settled")}
            <NextUpNow>{t("overview.next.now")}</NextUpNow>
          </>
        }
        description={t("cleanup.next.read.settled.detail")}
      />
      <NextUpStep
        object="envelope"
        title={t("cleanup.next.read.review")}
        description={t("cleanup.next.read.review.detail")}
      />
      <NextUpStep
        object="ledger"
        title={t("cleanup.next.read.undo")}
        description={t("cleanup.next.read.undo.detail")}
      />
    </NextUp>
  );
}

export function NextTime({ yourCall, t }: { readonly yourCall: boolean; readonly t: T }) {
  return (
    <NextUp title={t("cleanup.next.done")}>
      <NextUpStep
        object="door"
        title={t("cleanup.next.done.mail")}
        description={t("cleanup.next.done.mail.detail")}
      />
      <NextUpStep
        object="pigeonholes"
        title={t("cleanup.next.done.move")}
        description={t("cleanup.next.done.move.detail")}
      />
      {yourCall && (
        <NextUpStep
          object="envelope"
          title={t("cleanup.next.done.call")}
          description={t("cleanup.next.done.call.detail")}
        />
      )}
    </NextUp>
  );
}
