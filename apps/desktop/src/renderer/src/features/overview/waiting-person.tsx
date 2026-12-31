import { useLocale, useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useState } from "react";
import { PanelHead } from "#renderer/lib/panel-head.tsx";
import { EmailFoot, Facts } from "#renderer/lib/panel-parts.tsx";
import { SenderMailList } from "#renderer/lib/sender-mail-list.tsx";
import { useOpenEmail } from "#renderer/lib/use-open-email.ts";
import type { AttentionFilter } from "./plan-view.ts";
import { ageOf, type WaitingSender } from "./waiting-pages.ts";

export function WaitingPerson({
  filter,
  row,
  now,
  account,
  counted,
  onBack,
}: {
  readonly filter: AttentionFilter;
  readonly row: WaitingSender;
  readonly now: number;
  readonly account: { readonly displayName: string } | undefined;
  /** False while later pages may still add this sender's emails of another type. */
  readonly counted: boolean;
  readonly onBack: () => void;
}) {
  const t = useT();
  const [listing, setListing] = useState(false);
  const locale = useLocale();
  const age = ageOf(row.firstAt, now);
  const waited = t(age.unit === "days" ? "waiting.age.days" : "waiting.age.hours", {
    count: age.count,
  });
  const domain = row.domain;
  const email = useOpenEmail()(row.accountId, row.messageId);
  // A person at a free mail host is no company, so has no list.
  const company = domain !== null && row.senderKey.startsWith("d:") ? domain : undefined;
  const facts: (readonly [string, string])[] = [
    filter === "waiting"
      ? [t("waiting.person.waited"), waited]
      : [t("waiting.person.received"), t("waiting.person.ago", { age: waited })],
  ];
  if (counted) facts.push([t("waiting.person.emails"), row.emails.toLocaleString(locale)]);
  if (account !== undefined) facts.push([t("waiting.person.account"), account.displayName]);
  if (listing && company !== undefined)
    return (
      <SenderMailList
        domain={company}
        accountIds={[row.accountId]}
        backTo={company}
        onBack={() => setListing(false)}
      />
    );
  return (
    <>
      <PanelHead
        title={domain ?? t("waiting.noDomain")}
        back={{ label: t(`waiting.title.${filter}`), onBack }}
      />
      <Facts rows={facts} />
      <EmailFoot
        onAll={company === undefined ? undefined : () => setListing(true)}
        onOpen={email}
      />
    </>
  );
}
