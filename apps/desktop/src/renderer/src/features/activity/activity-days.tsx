import { BarChart } from "@pochimail/ui/components/bar-chart";
import { useLocale, useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import type { OutputOf } from "#shared/ipc/contract.ts";

type Day = OutputOf<"activity.days">["days"][number];

/** The emails changed each day over the last 30 days, as bars, with the total above and the span below. */
export function ActivityDays({ days }: { readonly days: readonly Day[] }) {
  const t = useT();
  const locale = useLocale();
  // A `YYYY-MM-DD` read at local noon stays on its day in every time zone.
  const dayFormat = new Intl.DateTimeFormat(locale, { month: "short", day: "numeric" });
  const labelOf = (day: Day) => dayFormat.format(new Date(`${day.date}T12:00:00`));
  const total = days.reduce((sum, day) => sum + day.emails, 0);
  const caption = t("activity.days.caption", { count: total });
  const first = days[0];
  return (
    <div className="flex w-full max-w-64 flex-col gap-2">
      <p aria-hidden="true" className="m-0 text-ui text-muted-foreground">
        {caption}
      </p>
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
      <p aria-hidden="true" className="m-0 flex justify-between text-caption text-muted-foreground">
        <span>{first === undefined ? null : labelOf(first)}</span>
        <span>{t("activity.today")}</span>
      </p>
    </div>
  );
}
