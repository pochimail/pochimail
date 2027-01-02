import { useLocale, useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import type { ReactNode } from "react";
import { companyOf } from "#renderer/lib/company-of.ts";
import { PanelHead } from "#renderer/lib/panel-head.tsx";
import { EmailFoot, Facts } from "#renderer/lib/panel-parts.tsx";
import { AccountAddress } from "#renderer/lib/provider-icon.tsx";
import { useCompanyMail } from "#renderer/lib/use-company-mail.tsx";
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
  readonly account: { readonly displayName: string; readonly provider: string } | undefined;
  /** False while later pages may still add this sender's emails of another type. */
  readonly counted: boolean;
  readonly onBack: () => void;
}) {
  const t = useT();
  const locale = useLocale();
  const age = ageOf(row.firstAt, now);
  const waited = t(age.unit === "days" ? "waiting.age.days" : "waiting.age.hours", {
    count: age.count,
  });
  const domain = row.domain;
  const email = useOpenEmail()(row.accountId, row.messageId);
  const company = companyOf(row);
  const mail = useCompanyMail(company, [row.accountId]);
  const facts: (readonly [string, ReactNode])[] = [
    filter === "waiting"
      ? [t("waiting.person.waited"), waited]
      : [t("waiting.person.received"), t("waiting.person.ago", { age: waited })],
  ];
  if (counted) facts.push([t("waiting.person.emails"), row.emails.toLocaleString(locale)]);
  if (account !== undefined)
    facts.push([
      t("waiting.person.account"),
      <AccountAddress key="account" provider={account.provider}>
        {account.displayName}
      </AccountAddress>,
    ]);
  if (mail.list !== null) return mail.list;
  return (
    <>
      <PanelHead back={{ label: t(`waiting.title.${filter}`), onBack }}>
        {domain ?? t("waiting.noDomain")}
      </PanelHead>
      <Facts rows={facts} />
      <EmailFoot onAll={company === undefined ? undefined : mail.showAll} onOpen={email} />
    </>
  );
}
