import type { EmailType } from "@pochimail/classification/model/email-type";
import { Icon } from "@pochimail/ui/components/icon";
import { LedgerRow } from "@pochimail/ui/components/ledger-row";
import { SpaceBar, type SpaceSegment } from "@pochimail/ui/components/space-bar";
import { Sparkline } from "@pochimail/ui/components/sparkline";
import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";
import type { UserLocale } from "@pochimail/ui/i18n/messages.ts";
import { cn, ROW_ACTION } from "@pochimail/ui/lib/utils";
import { Link } from "@tanstack/react-router";
import { isCleanupType } from "#renderer/lib/cleanup-types.ts";
import { monthLabel } from "#renderer/lib/month-label.ts";
import { carryAccount } from "#renderer/lib/nav-search.ts";
import { SECTION_TITLE_CLASS } from "#renderer/lib/screen-heading.tsx";
import { sizeLabel } from "#renderer/lib/size-label.ts";
import { TYPE_LABELS } from "#renderer/lib/type-labels.ts";
import type { LedgerFigures, LedgerRow as Row } from "./mailbox-view.ts";

function SpaceLine({ figures, t }: { readonly figures: LedgerFigures; readonly t: T }) {
  const stays = Math.max(0, figures.size - figures.canGoSize);
  const segments: SpaceSegment[] = [
    {
      id: "stays",
      label: t("overview.mailbox.space.stays"),
      value: stays,
      valueLabel: sizeLabel(stays, t),
      pattern: "stays",
    },
    {
      id: "can-go",
      label: t("overview.mailbox.space.canGo"),
      value: figures.canGoSize,
      valueLabel: sizeLabel(figures.canGoSize, t),
      pattern: "canGo",
    },
  ];
  const of = t("overview.mailbox.space.of", { size: sizeLabel(figures.size, t) });
  const shown = segments
    .filter((segment) => segment.value > 0)
    .map((segment, index, all) => (index === all.length - 1 ? { ...segment, note: of } : segment));
  return (
    <SpaceBar size="sm" total={figures.size} segments={shown}>
      {t("overview.mailbox.space.summary")}
    </SpaceBar>
  );
}

export function MailboxLedger({
  figures,
  rows,
  fresh,
  t,
  locale,
}: {
  readonly figures: LedgerFigures;
  readonly rows: readonly Row[];
  readonly fresh: Readonly<Partial<Record<EmailType, number>>>;
  readonly t: T;
  readonly locale: UserLocale;
}) {
  return (
    <section aria-labelledby="mailbox-title" className="flex min-w-0 flex-col gap-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <h2 id="mailbox-title" className={SECTION_TITLE_CLASS}>
          {t("overview.mailbox.title")}
        </h2>
        <p className="m-0 min-w-0 truncate text-caption text-muted-foreground">
          {t("overview.mailbox.scope", { count: figures.emails })}
        </p>
      </div>
      {figures.size > 0 && <SpaceLine figures={figures} t={t} />}
      <ul className="m-0 flex flex-col p-0">
        {rows.map((row) => {
          const name = t(TYPE_LABELS[row.type]);
          return (
            <LedgerRow
              key={row.type}
              className={
                isCleanupType(row.type) ? "relative rounded-sm hover:bg-accent" : undefined
              }
              locale={locale}
              count={row.emails}
              label={
                <>
                  {isCleanupType(row.type) ? (
                    <Link
                      to="/type/$typeId"
                      params={{ typeId: row.type }}
                      search={carryAccount}
                      className={cn("font-normal", ROW_ACTION)}
                    >
                      {name}
                    </Link>
                  ) : (
                    <span className="font-normal">{name}</span>
                  )}
                  {(fresh[row.type] ?? 0) > 0 && (
                    <span className="ml-2 text-caption font-medium text-pick-ink tabular-nums">
                      {t("new.badge", { count: fresh[row.type] ?? 0 })}
                    </span>
                  )}
                </>
              }
              trend={
                <span className="flex items-center gap-2">
                  {row.trend.length > 1 ? (
                    <Sparkline
                      className="w-18"
                      data={row.trend.map((point) => ({
                        id: point.month,
                        label: monthLabel(point.month, locale),
                        value: point.value,
                        valueLabel: t("overview.email.count", { count: point.value }),
                      }))}
                    >
                      {t("overview.mailbox.types.trend", { type: name })}
                    </Sparkline>
                  ) : (
                    <span aria-hidden="true" className="block w-18" />
                  )}
                  {isCleanupType(row.type) ? (
                    <Icon name="chev" className="size-4 text-muted-foreground" />
                  ) : (
                    <span aria-hidden="true" className="block size-4" />
                  )}
                </span>
              }
            />
          );
        })}
      </ul>
    </section>
  );
}
