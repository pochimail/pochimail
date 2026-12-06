import { EMAIL_TYPES } from "@pochimail/classification/model/email-type";
import { LedgerRow } from "@pochimail/ui/components/ledger-row";
import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";
import type { UserLocale } from "@pochimail/ui/i18n/messages.ts";
import { SECTION_TITLE_CLASS } from "#renderer/lib/screen-heading.tsx";
import { TYPE_LABELS } from "#renderer/lib/type-labels.ts";
import type { NewSince } from "#renderer/lib/whats-new.ts";
import type { TypeCounts } from "./mailbox-view.ts";

const Fresh = ({ text }: { readonly text: string }) => (
  <span className="font-medium text-pick-ink tabular-nums">{text}</span>
);

/** New since your last check: one row per type with new mail (its count now, then "+n"), and the mail still being sorted. */
export function NewLedger({
  news,
  counts,
  unsorted,
  t,
  locale,
}: {
  readonly news: NewSince;
  readonly counts: TypeCounts;
  /** Every email with no type yet: the unsorted row's count. */
  readonly unsorted: number;
  readonly t: T;
  readonly locale: UserLocale;
}) {
  const when = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(
    news.since,
  );
  return (
    <section aria-labelledby="new-title" className="flex min-w-0 flex-col gap-2">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id="new-title" className={SECTION_TITLE_CLASS}>
          {t("new.ledger")}
        </h2>
        <p className="m-0 text-ui text-muted-foreground">{t("new.since", { when })}</p>
      </div>
      <ul className="m-0 flex flex-col p-0">
        {EMAIL_TYPES.flatMap((type) => {
          const fresh = news.types[type];
          return fresh === undefined
            ? []
            : [
                <LedgerRow
                  key={type}
                  label={t(TYPE_LABELS[type])}
                  count={counts[type]}
                  trend={<Fresh text={t("new.badge", { count: fresh })} />}
                  locale={locale}
                />,
              ];
        })}
        {news.unclassified > 0 && (
          <LedgerRow
            label={t("new.unsorted")}
            count={unsorted}
            trend={<Fresh text={t("new.badge", { count: news.unclassified })} />}
            locale={locale}
          />
        )}
      </ul>
    </section>
  );
}
