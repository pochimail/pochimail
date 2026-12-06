import { LedgerRow } from "@pochimail/ui/components/ledger-row";
import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";
import type { UserLocale } from "@pochimail/ui/i18n/messages.ts";
import { Link } from "@tanstack/react-router";
import { carryAccount } from "#renderer/lib/nav-search.ts";
import { SECTION_TITLE_CLASS } from "#renderer/lib/screen-heading.tsx";
import type { OutputOf } from "#shared/ipc/contract.ts";

type Week = OutputOf<"overview.week">;

const ROWS = [
  ["received", "overview.week.received"],
  ["archived", "overview.week.archived"],
  ["trashed", "overview.week.trashed"],
  ["unsubscribed", "overview.week.unsubscribed"],
] as const;

/** This week, in place of the plan when there is nothing left to do: what came in and what was handled. */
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
      <h2 id="week-title" className={SECTION_TITLE_CLASS}>
        {t("overview.week.title")}
      </h2>
      <ul className="m-0 flex flex-col p-0">
        {ROWS.map(([id, label]) => (
          <LedgerRow key={id} label={t(label)} count={week[id]} locale={locale} />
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
