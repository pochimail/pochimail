import { BarChart } from "@pochimail/ui/components/bar-chart";
import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";
import type { OutputOf } from "#shared/ipc/contract.ts";

type Day = OutputOf<"activity.list">["days"][number];

export function ActivitySummary({
  days,
  locale,
  t,
}: {
  readonly days: readonly Day[];
  readonly locale: string;
  readonly t: T;
}) {
  const dayFormat = new Intl.DateTimeFormat(locale, { month: "short", day: "numeric" });
  const labelOf = (day: Day) => dayFormat.format(new Date(`${day.date}T12:00:00`));
  const total = days.reduce((sum, day) => sum + day.emails, 0);
  const caption = t("activity.days.caption", { count: total });
  const first = days[0];
  return (
    <section className="flex min-w-0 flex-wrap items-end justify-between gap-x-10 gap-y-5">
      <div className="min-w-0">
        <p className="m-0 font-display text-figure leading-none font-title tracking-title tabular-nums break-words">
          {new Intl.NumberFormat(locale).format(total)}
        </p>
        <p className="m-0 mt-1.5 text-ui text-muted-foreground">
          {t("activity.summary.handled", { count: total })}
        </p>
      </div>
      <div className="flex w-50 max-w-full min-w-0 flex-col gap-1.5">
        <BarChart
          data={days.map((day) => ({
            id: day.date,
            label: labelOf(day),
            value: day.emails,
            valueLabel: t("activity.days.day", { count: day.emails }),
          }))}
        >
          {caption}
        </BarChart>
        <p
          aria-hidden="true"
          className="m-0 flex flex-wrap justify-between gap-x-3 text-caption text-muted-foreground"
        >
          <span>{first === undefined ? null : labelOf(first)}</span>
          <span>{t("activity.today")}</span>
        </p>
      </div>
    </section>
  );
}
