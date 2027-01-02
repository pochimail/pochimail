import { READ_DEPTHS, type ReadDepth } from "@pochimail/mailbox/policies/read-depth";
import { SegmentedRadioGroup, SegmentedRadioItem } from "@pochimail/ui/components/radio-group";
import { useLocale, useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import type { DepthOption } from "./depth-choice.ts";

const LABELS = {
  1: "readDepth.month1",
  3: "readDepth.month3",
  6: "readDepth.month6",
  12: "readDepth.year1",
  36: "readDepth.year3",
  all: "readDepth.all",
} as const;

const keyOf = (depth: ReadDepth) => depth ?? "all";

export function DepthPicker({
  options,
  selected,
  onPick,
}: {
  readonly options: readonly DepthOption[];
  readonly selected: DepthOption | undefined;
  readonly onPick: (depth: ReadDepth) => void;
}) {
  const t = useT();
  const locale = useLocale();
  const since = selected?.figures?.since;
  const date = (iso: string) =>
    new Intl.DateTimeFormat(locale, {
      dateStyle: "long",
      timeZone: "UTC",
    }).format(new Date(iso));
  const from = () => {
    if (selected?.depth === null) return t("readDepth.fromStart");
    return since == null ? null : t("readDepth.from", { date: date(since) });
  };
  return (
    <div className="flex flex-col gap-2">
      <SegmentedRadioGroup
        aria-label={t("readDepth.title")}
        className="flex-wrap"
        value={selected === undefined ? "" : String(keyOf(selected.depth))}
        onValueChange={(value) => {
          const depth = READ_DEPTHS.find((each) => String(keyOf(each)) === value);
          if (depth !== undefined) onPick(depth);
        }}
      >
        {options.map(({ depth, had }) => (
          <SegmentedRadioItem
            key={keyOf(depth)}
            value={String(keyOf(depth))}
            disabled={had}
            className="flex-1 px-2 disabled:pointer-events-none disabled:opacity-40"
          >
            {t(LABELS[keyOf(depth)])}
          </SegmentedRadioItem>
        ))}
      </SegmentedRadioGroup>
      <p className="m-0 min-h-5 text-ui text-muted-foreground">{from()}</p>
    </div>
  );
}
