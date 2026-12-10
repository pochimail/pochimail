import { SenderMap } from "@pochimail/ui/components/sender-map";
import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { formatCount } from "@pochimail/ui/lib/format-number";
import { splitTail } from "@pochimail/ui/lib/split-tail";
import { useSelectedAccounts } from "#renderer/lib/use-selected-accounts.ts";
import { rowKey, type SectionRow } from "./section-plan.ts";
import { useRowNames } from "./sender-names.ts";

const SMALLER = "smaller";

interface MapBox {
  readonly row: SectionRow;
  readonly value: number;
}

export const mapBoxesOf = (rows: readonly SectionRow[]): MapBox[] =>
  splitTail(rows.map((row) => ({ row, value: row.emails }))).shown;

export function SenderMapView({
  rows,
  senders,
  emails,
  isPicked,
  selected,
  onOpen,
  t,
  locale,
}: {
  readonly rows: readonly SectionRow[];
  readonly senders: number;
  readonly emails: number;
  readonly isPicked: (row: SectionRow) => boolean;
  readonly selected: string | null;
  readonly onOpen: (row: SectionRow) => void;
  readonly t: T;
  readonly locale: string;
}) {
  const shown = mapBoxesOf(rows);
  const { nameOf } = useRowNames(shown.map((box) => box.row));
  const { list, accountIds } = useSelectedAccounts();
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
              valueLabel: `${t("review.row.emails", { count: tailEmails })} · ${t("section.map.inList")}`,
            }
          : undefined
      }
      onSelect={(id) => {
        const row = byKey.get(id);
        if (row !== undefined) onOpen(row);
      }}
    >
      {t("section.map.caption")}
    </SenderMap>
  );
}
