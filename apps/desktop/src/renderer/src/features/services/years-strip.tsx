import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { cn } from "@pochimail/ui/lib/utils";

const SHOWN = 12;

// Fixed steps, so the same shade means the same volume on every row: a yearly sender stays pale.
const shadeOf = (emails: number) => {
  if (emails === 0) return "bg-ink-5 opacity-40";
  if (emails < 4) return "bg-ink-4";
  return emails < 12 ? "bg-ink-3" : "bg-ink-1";
};

export const shownYears = (now: number): readonly string[] =>
  Array.from({ length: SHOWN }, (_, n) => String(new Date(now).getUTCFullYear() - SHOWN + 1 + n));

export function YearsStrip({
  years,
  shown,
}: {
  readonly years: Readonly<Record<string, number>>;
  readonly shown: readonly string[];
}) {
  const t = useT();
  const written = Object.entries(years)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([year, emails]) => `${year}: ${emails}`)
    .join(t("list.separator"));
  return (
    <span role="img" aria-label={written} title={written} className="grid grid-cols-12 gap-0.5">
      {shown.map((year) => (
        <span
          key={year}
          className={cn(
            "h-4 rounded-bar forced-colors:border forced-colors:border-[CanvasText]",
            shadeOf(years[year] ?? 0),
          )}
        />
      ))}
    </span>
  );
}
