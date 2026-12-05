import { SenderMap } from "@pochimail/ui/components/sender-map";
import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { formatCount } from "@pochimail/ui/lib/format-number";
import { splitTail } from "@pochimail/ui/lib/split-tail";
import { rowKey, type SectionRow } from "./section-plan.ts";
import { useRowNames } from "./sender-names.ts";

const SMALLER = "smaller";

/** One box per company across accounts: the same company in two accounts is one box of their emails added up. */
interface MapEntry {
  readonly key: string;
  /** The biggest of its rows: the one the box names and opens. */
  readonly first: SectionRow;
  readonly rows: readonly SectionRow[];
  readonly value: number;
}

const entriesOf = (rows: readonly SectionRow[]): MapEntry[] => {
  const byKey = new Map<string, MapEntry>();
  for (const row of rows) {
    const known = byKey.get(row.senderKey);
    byKey.set(row.senderKey, {
      key: row.senderKey,
      first: known?.first ?? row,
      rows: [...(known?.rows ?? []), row],
      value: (known?.value ?? 0) + row.emails,
    });
  }
  return [...byKey.values()];
};

/** The boxes the map draws on their own, biggest first: the rest of the section shares the tail box. */
export const mapBoxesOf = (rows: readonly SectionRow[]): MapEntry[] =>
  splitTail(entriesOf(rows)).shown;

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
  const { nameOf } = useRowNames(shown.flatMap((entry) => entry.rows));
  const byKey = new Map(shown.map((entry) => [entry.key, entry]));
  const tailSenders = senders - shown.reduce((sum, entry) => sum + entry.rows.length, 0);
  const tailEmails = emails - shown.reduce((sum, entry) => sum + entry.value, 0);
  return (
    <SenderMap
      senders={shown.map((entry) => {
        const pick = entry.rows.some(isPicked);
        return {
          id: entry.key,
          label: nameOf(entry.first) ?? "…",
          value: entry.value,
          valueLabel: `${formatCount(entry.value, locale)}${pick ? ` · ${t("section.map.pick")}` : ""}`,
          pick,
          selected: entry.rows.some((row) => rowKey(row) === selected),
        };
      })}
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
        const first = byKey.get(id)?.first;
        if (first === undefined) onTail();
        else onOpen(first);
      }}
    >
      {t("section.map.caption")}
    </SenderMap>
  );
}
