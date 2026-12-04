import { SpaceBar, type SpaceSegment } from "@pochimail/ui/components/space-bar";
import { Sparkline } from "@pochimail/ui/components/sparkline";
import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";
import type { UserLocale } from "@pochimail/ui/i18n/messages.ts";
import { Link } from "@tanstack/react-router";
import { SECTION_TITLE_CLASS } from "../../lib/screen-heading.tsx";
import { TYPE_LABELS } from "../../lib/type-labels.ts";
import type { TypeRow } from "./mailbox-view.ts";
import { monthLabel } from "./month-label.ts";

/** One row per type: its count, its monthly trend, and the shares Pochi would clean and has handled. Opens the type's section. */
export function TypeRows({
  rows,
  t,
  locale,
}: {
  readonly rows: readonly TypeRow[];
  readonly t: T;
  readonly locale: UserLocale;
}) {
  return (
    <section aria-labelledby="types-title" className="flex flex-col gap-2">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <h2 id="types-title" className={SECTION_TITLE_CLASS}>
          {t("overview.mailbox.types.title")}
        </h2>
        <p className="m-0 text-caption text-muted-foreground">{t("overview.mailbox.types.hint")}</p>
      </div>
      <ul className="m-0 flex list-none flex-col divide-y border-y p-0">
        {rows.map((row) => {
          const name = t(TYPE_LABELS[row.type]);
          return (
            <li
              key={row.type}
              className="relative grid grid-cols-[8rem_minmax(0,1fr)] items-center gap-x-4 gap-y-2 rounded-sm py-3 focus-within:ring-2 focus-within:ring-ring hover:bg-accent @tablet:grid-cols-[minmax(7rem,1fr)_6rem_9rem_minmax(0,1.4fr)] @desktop:grid-cols-[minmax(9rem,1fr)_6rem_12rem_minmax(0,1.6fr)]"
            >
              <Link
                to="/type/$typeId"
                params={{ typeId: row.type }}
                search={(prev) => (prev.account === undefined ? {} : { account: prev.account })}
                className="min-w-0 break-words text-body font-medium outline-none after:absolute after:inset-0 after:content-['']"
              >
                {name}
              </Link>
              <span className="justify-self-end font-display text-title-sm leading-none font-title tabular-nums @tablet:justify-self-start">
                {row.emails.toLocaleString(locale)}
              </span>
              {row.trend.length > 1 ? (
                <Sparkline
                  data={row.trend.map((point) => ({
                    id: point.month,
                    label: monthLabel(point.month, locale),
                    value: point.value,
                    valueLabel: t("overview.email.count", { count: point.value }),
                  }))}
                  className="w-full"
                >
                  {t("overview.mailbox.types.trend", { type: name })}
                </Sparkline>
              ) : (
                <span aria-hidden="true" />
              )}
              <TypeShares row={row} name={name} t={t} />
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function TypeShares({ row, name, t }: { row: TypeRow; name: string; t: T }) {
  if (!row.cleanable)
    return (
      <span className="text-ui text-muted-foreground">
        {t("overview.mailbox.types.notCleaned")}
      </span>
    );
  if (row.canGoPercent === 0 && row.handledPercent === 0)
    return (
      <span className="text-ui text-muted-foreground">{t("overview.mailbox.types.nothing")}</span>
    );
  const segments: SpaceSegment[] = [
    {
      id: "can-go",
      label: t("overview.mailbox.types.canGo"),
      value: row.canGoPercent,
      valueLabel: t("overview.mailbox.types.share", { percent: row.canGoPercent }),
      pattern: "hatched",
    },
    {
      id: "handled",
      label: t("overview.mailbox.types.handled"),
      value: row.handledPercent,
      valueLabel: t("overview.mailbox.types.share", { percent: row.handledPercent }),
      pattern: "solid",
    },
  ];
  return (
    <SpaceBar total={100} segments={segments.filter((segment) => segment.value > 0)}>
      {t("overview.mailbox.types.summary", { type: name })}
    </SpaceBar>
  );
}
