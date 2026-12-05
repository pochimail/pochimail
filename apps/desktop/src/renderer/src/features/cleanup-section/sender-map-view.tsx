import { SenderMap } from "@pochimail/ui/components/sender-map";
import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { formatCount } from "@pochimail/ui/lib/format-number";
import { splitTail } from "@pochimail/ui/lib/split-tail";
import { rowKey, type SectionRow } from "./section-plan.ts";
import { useRowNames } from "./sender-names.ts";

const SMALLER = "smaller";

/** The senders the map draws as their own box, biggest first: the rest of the section shares the tail box. */
export const mapBoxesOf = (rows: readonly SectionRow[]): SectionRow[] =>
  splitTail(rows.map((row) => ({ row, value: row.emails }))).shown.map((each) => each.row);

/**
 * The section as a treemap: area is emails, striped when Pochi would act on the sender. Every sender of the section
 * not drawn shares one tail box, which opens the list.
 */
export function SenderMapView({
  rows,
  senders,
  emails,
  isPicked,
  selected,
  onOpen,
  onTail,
  t,
  locale,
}: {
  readonly rows: readonly SectionRow[];
  /** All senders and emails of the section, so the tail box covers what the map does not draw. */
  readonly senders: number;
  readonly emails: number;
  readonly isPicked: (row: SectionRow) => boolean;
  readonly selected: string | null;
  readonly onOpen: (row: SectionRow) => void;
  readonly onTail: () => void;
  readonly t: T;
  readonly locale: string;
}) {
  const shown = mapBoxesOf(rows);
  const { nameOf } = useRowNames(shown);
  const byKey = new Map(shown.map((row) => [rowKey(row), row]));
  const tailSenders = senders - shown.length;
  const tailEmails = emails - shown.reduce((sum, row) => sum + row.emails, 0);
  return (
    <SenderMap
      senders={shown.map((row) => ({
        id: rowKey(row),
        label: nameOf(row) ?? "…",
        value: row.emails,
        valueLabel: `${formatCount(row.emails, locale)}${isPicked(row) ? ` · ${t("section.map.pick")}` : ""}`,
        pick: isPicked(row),
        selected: selected === rowKey(row),
      }))}
      smaller={
        tailSenders > 0 && tailEmails > 0
          ? {
              id: SMALLER,
              label: t("section.map.smaller", { count: tailSenders }),
              value: tailEmails,
              valueLabel: t("review.row.emails", { count: tailEmails }),
            }
          : undefined
      }
      onSelect={(id) => {
        const row = byKey.get(id);
        if (row === undefined) onTail();
        else onOpen(row);
      }}
    >
      {t("section.map.caption")}
    </SenderMap>
  );
}
