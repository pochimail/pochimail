import { LedgerCount, LedgerLabel, LedgerRow } from "@pochimail/ui/components/ledger-row";
import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";
import type { UserLocale } from "@pochimail/ui/i18n/messages.ts";
import { Link } from "@tanstack/react-router";
import { carryAccount } from "#renderer/lib/nav-search.ts";
import { SectionTitle } from "#renderer/lib/screen-heading.tsx";
import type { OutputOf } from "#shared/ipc/contract.ts";

type Week = OutputOf<"overview.week">;

const ROWS = [
  ["received", "overview.week.received"],
  ["archived", "overview.week.archived"],
  ["autoArchived", "overview.week.autoArchived"],
  ["trashed", "overview.week.trashed"],
  ["unsubscribed", "overview.week.unsubscribed"],
] as const;

export function WeekLedger({
  week,
  t,
  locale,
}: {
  readonly week: Week;
  readonly t: T;
  readonly locale: UserLocale;
}) {
  return (
    <section aria-labelledby="week-title" className="flex min-w-0 flex-col gap-2">
      <SectionTitle id="week-title">{t("overview.week.title")}</SectionTitle>
      <ul className="m-0 flex flex-col p-0">
        {ROWS.filter(([id]) => id !== "autoArchived" || week[id] > 0).map(([id, label]) => (
          <LedgerRow key={id}>
            <LedgerLabel>{t(label)}</LedgerLabel>
            <LedgerCount>{week[id].toLocaleString(locale)}</LedgerCount>
          </LedgerRow>
        ))}
      </ul>
      <Link
        to="/activity"
        search={carryAccount}
        className="self-start text-ui underline underline-offset-2"
      >
        {t("overview.week.activity")}
      </Link>
    </section>
  );
}
