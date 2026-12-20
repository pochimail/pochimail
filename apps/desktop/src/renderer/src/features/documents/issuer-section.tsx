import type { DocumentKind } from "@pochimail/documents/model/document-kind";
import { Button } from "@pochimail/ui/components/button";
import { EmptyState } from "@pochimail/ui/components/empty-state";
import { MonthStrip, MonthStripLabel, MonthStripMark } from "@pochimail/ui/components/month-strip";
import { PillRadioGroup, PillRadioGroupItem } from "@pochimail/ui/components/pill-radio-group";
import { Skeleton } from "@pochimail/ui/components/skeleton";
import { type T, useLocale } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { SECTION_TITLE_CLASS } from "#renderer/lib/screen-heading.tsx";
import { shortMonthNames } from "./documents-copy.ts";
import type { IssuerRow as Issuer } from "./documents-view.ts";
import { ISSUER_COLUMNS, IssuerRow } from "./issuer-row.tsx";

const LEGEND = [
  ["saved", "documents.legend.saved"],
  ["missing", "documents.legend.missing"],
  ["none", "documents.legend.none"],
] as const;

const QUARTERS = [0, 3, 6, 9] as const;
const LOADING_ROWS = ["first", "second", "third"] as const;

export function IssuerRowsLoading() {
  return (
    <div className="flex flex-col gap-3">
      {LOADING_ROWS.map((row) => (
        <Skeleton key={row} className="h-16" />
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
  return (
    <section aria-labelledby="issuers-title" className="flex min-w-0 flex-col gap-4">
      <header className="flex flex-wrap items-baseline gap-x-3 gap-y-2">
        <h2 id="issuers-title" className={SECTION_TITLE_CLASS}>
          {t("documents.issuers.title")}
        </h2>
        <span className="text-ui text-muted-foreground">
          {t("documents.issuers.scope", { kind: t(`documents.kind.${kind}`), year: year ?? "" })}
        </span>
        {years.length > 1 && year !== undefined && (
          <PillRadioGroup
            value={year}
            onValueChange={onYear}
            aria-label={t("documents.year.label")}
            className="ml-auto"
          >
            {years.map((each) => (
              <PillRadioGroupItem key={each.year} value={each.year}>
                {each.year}
              </PillRadioGroupItem>
            ))}
          </PillRadioGroup>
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
          <div
            aria-hidden="true"
            className={`grid gap-x-4 border-b border-border pb-1 ${ISSUER_COLUMNS}`}
          >
            <span className="col-start-2 justify-self-end text-overline text-muted-foreground @max-compact:hidden">
              {t("documents.months.header", { year: year ?? "" })}
            </span>
            <MonthStrip className="@max-compact:hidden">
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
                kind={kind}
                year={year ?? ""}
                selected={selected?.domain === issuer.domain}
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
          <ul className="m-0 flex list-none flex-wrap gap-x-5 gap-y-1 p-0 text-caption text-muted-foreground">
            {LEGEND.map(([state, key]) => (
              <li key={state} className="flex items-center gap-2">
                <MonthStrip className="w-3 grid-cols-1" aria-hidden="true" role="presentation">
                  <MonthStripMark state={state} />
                </MonthStrip>
                {t(key)}
              </li>
            ))}
            <li className="basis-full">{t("documents.legend.how")}</li>
          </ul>
        </>
      )}
      {!loading && !failed && issuers.length === 0 && year !== undefined && (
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
