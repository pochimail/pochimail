import type { EmailType } from "@pochimail/classification/model/email-type";
import { BarChart } from "@pochimail/ui/components/bar-chart";
import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useQuery } from "@tanstack/react-query";
import { queryKeys } from "#renderer/lib/query/keys.ts";
import { useWorkerClient } from "#renderer/lib/worker-context.tsx";
import type { SectionRow } from "./section-plan.ts";

/** One sender's emails per week over half a year: ink bars, read with their table. */
export function WeeklyChart({ row, type, t }: { row: SectionRow; type: EmailType; t: T }) {
  const client = useWorkerClient();
  const volume = useQuery({
    queryKey: queryKeys.senderVolume(row.accountId, type, row.senderKey),
    queryFn: () =>
      client.call("review.senderVolume", {
        accountId: row.accountId,
        type,
        senderKey: row.senderKey,
      }),
  });
  const weeks = volume.data?.weeks;
  return weeks === undefined ? (
    <div className="aspect-10/3 w-full max-w-xs" aria-hidden="true" />
  ) : (
    <BarChart
      className="max-w-xs"
      data={weeks.map((value, index) => ({
        id: String(index),
        label: t("section.panel.weeksAgo", { count: weeks.length - 1 - index }),
        value,
        valueLabel: t("review.row.emails", { count: value }),
      }))}
    >
      {t("section.panel.weekly")}
    </BarChart>
  );
}
