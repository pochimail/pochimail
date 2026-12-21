import { PillRadioGroup, PillRadioGroupItem } from "@pochimail/ui/components/pill-radio-group";
import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";
import type { ActivityShow } from "#renderer/lib/query/activity-query.ts";

const SHOWS = ["all", "undo", "look"] as const;
const isShow = (value: string): value is ActivityShow => value === "undo" || value === "look";

export function ActivityFilters({
  counts,
  show,
  onShow,
  locale,
  t,
}: {
  readonly counts: Readonly<Record<ActivityShow, number>>;
  readonly show: ActivityShow | undefined;
  readonly onShow: (show: ActivityShow | undefined) => void;
  readonly locale: string;
  readonly t: T;
}) {
  const number = new Intl.NumberFormat(locale);
  return (
    <PillRadioGroup
      aria-label={t("activity.filter.label")}
      value={show ?? "all"}
      onValueChange={(value) => onShow(isShow(value) ? value : undefined)}
    >
      {SHOWS.filter((value) => value !== "look" || counts.look > 0 || show === "look").map(
        (value) => (
          <PillRadioGroupItem key={value} value={value} className="group gap-1.5">
            {t(`activity.filter.${value}`)}
            {value === "all" ? null : " "}
            {value === "all" ? null : (
              <span className="font-normal tabular-nums text-muted-foreground group-data-[state=checked]:text-current group-data-[state=checked]:opacity-75">
                {number.format(counts[value])}
              </span>
            )}
          </PillRadioGroupItem>
        ),
      )}
    </PillRadioGroup>
  );
}
