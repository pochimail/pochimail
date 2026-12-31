import { Button } from "@pochimail/ui/components/button";
import { Icon } from "@pochimail/ui/components/icon";
import { useLocale, useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { openGmailSearch } from "#renderer/lib/open-gmail-search.ts";
import { PanelHead } from "#renderer/lib/panel-head.tsx";
import { Facts, PANEL_FOOT } from "#renderer/lib/panel-parts.tsx";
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
  readonly account: { readonly provider: string; readonly displayName: string } | undefined;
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
  const gmail = account?.provider === "google" ? account.displayName : undefined;
  const email = useOpenEmail()(row.accountId, row.messageId);
  // Gmail can search for the whole domain; Outlook shows the newest email.
  const outlook = account?.provider === "microsoft" ? email : null;
  const facts: (readonly [string, string])[] = [
    filter === "waiting"
      ? [t("waiting.person.waited"), waited]
      : [t("waiting.person.received"), t("waiting.person.ago", { age: waited })],
  ];
  if (counted) facts.push([t("waiting.person.emails"), row.emails.toLocaleString(locale)]);
  if (account !== undefined) facts.push([t("waiting.person.account"), account.displayName]);
  return (
    <>
      <PanelHead
        title={domain ?? t("waiting.noDomain")}
        back={{ label: t(`waiting.title.${filter}`), onBack }}
      />
      <Facts rows={facts} />
      {outlook !== null && (
        <div className={PANEL_FOOT}>
          <Button className="self-end" onClick={outlook.open}>
            {t(outlook.label)}
            <Icon name="ext" className="size-4" />
          </Button>
        </div>
      )}
      {gmail !== undefined && domain !== null && row.senderKey.startsWith("d:") && (
        <div className={PANEL_FOOT}>
          <Button
            className="self-end"
            onClick={() => openGmailSearch({ account: gmail, domain }, t)}
          >
            {t("section.panel.gmail")}
            <Icon name="ext" className="size-4" />
          </Button>
        </div>
      )}
    </>
  );
}
