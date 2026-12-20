import { BarChart } from "@pochimail/ui/components/bar-chart";
import { segmentVariants } from "@pochimail/ui/components/storage-bar";
import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { cn } from "@pochimail/ui/lib/utils";
import type { OutputOf } from "#shared/ipc/contract.ts";

type Day = OutputOf<"activity.list">["days"][number];

function Swatch({ pattern }: { readonly pattern: "solid" | "hatched" }) {
  return (
    <i
      aria-hidden="true"
      className={cn(segmentVariants({ pattern }), "inline-block h-1.5 w-3 rounded-full")}
    />
  );
}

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
    <section className="grid min-w-0 grid-cols-1 items-end gap-x-10 gap-y-5 @tablet:grid-cols-[auto_minmax(0,22rem)] @tablet:justify-between">
      <div className="min-w-0">
        <p className="m-0 font-display text-figure leading-none font-title tracking-title tabular-nums break-words">
          {new Intl.NumberFormat(locale).format(total)}
        </p>
        <p className="m-0 mt-1.5 text-ui text-muted-foreground">
          {t("activity.summary.handled", { count: total })}
        </p>
      </div>
      <div className="flex w-full max-w-88 min-w-0 flex-col gap-1.5 @tablet:justify-self-end">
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
      <p className="m-0 hidden flex-wrap items-center gap-x-4 gap-y-1 text-caption text-muted-foreground @tablet:col-span-2 @desktop:flex">
        <span className="inline-flex items-center gap-1.5">
          <Swatch pattern="solid" />
          {t("activity.legend.changed")}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Swatch pattern="hatched" />
          {t("activity.legend.kept")}
        </span>
      </p>
    </section>
  );
}
