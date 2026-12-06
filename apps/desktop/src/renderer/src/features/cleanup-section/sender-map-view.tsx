import { SenderMap } from "@pochimail/ui/components/sender-map";
import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { formatCount } from "@pochimail/ui/lib/format-number";
import { splitTail } from "@pochimail/ui/lib/split-tail";
import { useSelectedAccounts } from "#renderer/lib/use-selected-accounts.ts";
import { rowKey, type SectionRow } from "./section-plan.ts";
import { useRowNames } from "./sender-names.ts";

const SMALLER = "smaller";

/** One box per sender group of one account: what a box shows is exactly what acting on it reaches. */
interface MapBox {
  readonly row: SectionRow;
  readonly value: number;
}

/** The boxes the map draws on their own, biggest first: the rest of the section shares the tail box. */
export const mapBoxesOf = (rows: readonly SectionRow[]): MapBox[] =>
  splitTail(rows.map((row) => ({ row, value: row.emails }))).shown;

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
  const { nameOf } = useRowNames(shown.map((box) => box.row));
  const { list, accountIds } = useSelectedAccounts();
  /** With several accounts the same company can have a box in each: the box names its account. */
  const accountOf = (row: SectionRow) =>
    accountIds.length > 1 ? list.find((each) => each.id === row.accountId)?.displayName : undefined;
  const byKey = new Map(shown.map((box) => [rowKey(box.row), box.row]));
  const tailSenders = senders - shown.length;
  const tailEmails = emails - shown.reduce((sum, box) => sum + box.value, 0);
  return (
    <SenderMap
      senders={shown.map(({ row, value }) => {
        const pick = isPicked(row);
        const account = accountOf(row);
        return {
          id: rowKey(row),
          label: nameOf(row) ?? "…",
          value,
          valueLabel: [
            formatCount(value, locale),
            ...(account === undefined ? [] : [account]),
            ...(pick ? [t("section.map.pick")] : []),
          ].join(" · "),
          pick,
          selected: rowKey(row) === selected,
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
        const row = byKey.get(id);
        if (row === undefined) onTail();
        else onOpen(row);
      }}
    >
      {t("section.map.caption")}
    </SenderMap>
  );
}
