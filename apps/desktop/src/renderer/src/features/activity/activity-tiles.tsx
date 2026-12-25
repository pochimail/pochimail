import { useLocale, useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { ActivityObject } from "@pochimail/ui/illustrations/activity-objects";
import type { ActivityShow } from "#renderer/lib/query/activity-query.ts";
import { ACTIVITY_SHOWS } from "#shared/ipc/cleanup-contract.ts";

export function ActivityTiles({
  counts,
  show,
  onShow,
}: {
  readonly counts: Readonly<Record<ActivityShow, number>>;
  readonly show: ActivityShow | undefined;
  readonly onShow: (show: ActivityShow | undefined) => void;
}) {
  const t = useT();
  const locale = useLocale();
  return (
    <fieldset className="m-0 grid min-w-0 grid-cols-3 gap-2.5 border-0 p-0">
      <legend className="sr-only">{t("activity.filter.label")}</legend>
      {ACTIVITY_SHOWS.map((kind) => (
        <button
          key={kind}
          type="button"
          data-u="activity"
          aria-pressed={show === kind}
          onClick={() => onShow(show === kind ? undefined : kind)}
          className="flex min-w-0 flex-col items-center gap-1 rounded-2xl border-2 border-transparent bg-(--u-wall) px-1 pt-3 pb-2 text-center text-ui font-medium text-muted-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring aria-pressed:border-foreground aria-pressed:text-foreground"
        >
          <ActivityObject name={kind} className="h-14 w-full @tablet:h-19" />
          <span className="max-w-full break-words">{t(`activity.tile.${kind}`)}</span>
          <span className="mt-auto font-display text-title-sm leading-none text-foreground tabular-nums">
            {counts[kind].toLocaleString(locale)}
          </span>
        </button>
      ))}
    </fieldset>
  );
}
