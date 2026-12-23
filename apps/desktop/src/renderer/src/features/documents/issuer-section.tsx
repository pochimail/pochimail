import type { DocumentKind } from "@pochimail/documents/model/document-kind";
import { Button } from "@pochimail/ui/components/button";
import { EmptyState } from "@pochimail/ui/components/empty-state";
import { MonthStrip, MonthStripLabel, MonthStripMark } from "@pochimail/ui/components/month-strip";
import { SegmentedRadioGroup, SegmentedRadioItem } from "@pochimail/ui/components/radio-group";
import { Skeleton } from "@pochimail/ui/components/skeleton";
import { type T, useLocale } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { SECTION_TITLE_CLASS } from "#renderer/lib/screen-heading.tsx";
import { shortMonthNames } from "./documents-copy.ts";
import type { IssuerRow as Issuer } from "./documents-view.ts";
import { ISSUER_COLUMNS, IssuerRow, MONTH_COLUMNS } from "./issuer-row.tsx";

const QUARTERS = [0, 3, 6, 9] as const;
const LOADING_ROWS = ["first", "second", "third"] as const;

export function IssuerRowsLoading() {
  return (
    <div className="flex flex-col">
      {LOADING_ROWS.map((row) => (
        <div key={row} className={`grid items-center gap-x-3.5 py-2.5 ${ISSUER_COLUMNS}`}>
          <Skeleton className="size-8 rounded-lg" />
          <div className="flex flex-col gap-1.5">
            <Skeleton className="h-3 w-1/2" />
            <Skeleton className="h-2.5 w-1/3" />
          </div>
          <MonthStrip aria-hidden="true" role="presentation" className={MONTH_COLUMNS}>
            <Skeleton className="col-span-12 h-3" />
          </MonthStrip>
        </div>
      ))}
    </div>
  );
}

export function IssuerSection({
  kind,
  years,
  year,
  issuers,
  nameOf,
  selected,
  mailbox,
  reading,
  gone,
  loading,
  failed,
  hasMore,
  loadingMore,
  saving,
  onYear,
  onSelect,
  onSave,
  onMore,
  onRetry,
  t,
}: {
  readonly kind: DocumentKind;
  readonly years: readonly { readonly year: string }[];
  readonly year: string | undefined;
  readonly issuers: readonly Issuer[];
  readonly nameOf: (issuer: Issuer) => string;
  readonly selected: Issuer | undefined;
  readonly mailbox: string;
  readonly reading: boolean;
  readonly gone: boolean;
  readonly loading: boolean;
  readonly failed: boolean;
  readonly hasMore: boolean;
  readonly loadingMore: boolean;
  readonly saving: boolean;
  readonly onYear: (year: string) => void;
  readonly onSelect: (issuer: Issuer) => void;
  readonly onSave: (issuer: Issuer) => void;
  readonly onMore: () => void;
  readonly onRetry: () => void;
  readonly t: T;
}) {
  const locale = useLocale();
  const names = shortMonthNames(locale);
  const legend = [
    ["saved", t("documents.legend.saved")],
    ["missing", t("documents.legend.missing", { mailbox })],
    ["none", t("documents.legend.none")],
  ] as const;
  return (
    <section aria-labelledby="issuers-title" className="flex min-w-0 flex-col gap-4">
      <header className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <h2 id="issuers-title" className={SECTION_TITLE_CLASS}>
          {t("documents.issuers.title")}
        </h2>
        <span className="text-ui text-muted-foreground">
          {t("documents.issuers.scope", { kind: t(`documents.kind.${kind}`), year: year ?? "" })}
        </span>
        {years.length > 1 && year !== undefined && (
          <SegmentedRadioGroup
            value={year}
            onValueChange={onYear}
            aria-label={t("documents.year.label")}
          >
            {years.map((each) => (
              <SegmentedRadioItem key={each.year} value={each.year}>
                {each.year}
              </SegmentedRadioItem>
            ))}
          </SegmentedRadioGroup>
        )}
      </header>
      {loading && (
        <div role="status" aria-label={t("documents.loading")}>
          <IssuerRowsLoading />
        </div>
      )}
      {failed && (
        <p role="alert" className="m-0 flex flex-wrap items-center gap-3 text-ui">
          {t("documents.error.title")}
          <Button variant="secondary" size="sm" onClick={onRetry}>
            {t("documents.retry")}
          </Button>
        </p>
      )}
      {issuers.length > 0 && (
        <>
          <div aria-hidden="true" className={`grid gap-x-3.5 ${ISSUER_COLUMNS}`}>
            <MonthStrip className={`col-start-3 ${MONTH_COLUMNS}`}>
              {QUARTERS.map((month) => (
                <MonthStripLabel key={month} className="col-span-3 text-left">
                  {names[month]}
                </MonthStripLabel>
              ))}
            </MonthStrip>
          </div>
          <ul className="m-0 flex list-none flex-col p-0">
            {issuers.map((issuer) => (
              <IssuerRow
                key={issuer.domain}
                issuer={issuer}
                name={nameOf(issuer)}
                year={year ?? ""}
                mailbox={mailbox}
                selected={selected?.domain === issuer.domain}
                reading={reading}
                gone={gone}
                saving={saving}
                onSelect={() => onSelect(issuer)}
                onSave={() => onSave(issuer)}
                t={t}
              />
            ))}
          </ul>
          {hasMore && (
            <Button
              variant="secondary"
              className="self-start"
              disabled={loadingMore}
              onClick={onMore}
            >
              {t("documents.issuers.more")}
            </Button>
          )}
          {!reading && (
            <ul className="m-0 flex list-none flex-wrap gap-x-5 gap-y-1 p-0 text-caption text-muted-foreground">
              {legend.map(([state, text]) => (
                <li key={state} className="flex items-center gap-2">
                  <MonthStrip className="w-3 grid-cols-1" aria-hidden="true" role="presentation">
                    <MonthStripMark state={state} />
                  </MonthStrip>
                  {text}
                </li>
              ))}
              <li className="basis-full">{t("documents.legend.how", { mailbox })}</li>
            </ul>
          )}
        </>
      )}
      {reading && !loading && !failed && (
        <>
          <div aria-hidden="true">
            <IssuerRowsLoading />
          </div>
          <p className="m-0 text-caption text-muted-foreground">{t("documents.reading.note")}</p>
        </>
      )}
      {!reading && !loading && !failed && issuers.length === 0 && year !== undefined && (
        <EmptyState
          size="panel"
          object="cabinet"
          title={t("documents.issuers.empty", { year })}
          description={t("documents.issuers.empty.body")}
        />
      )}
    </section>
  );
}
