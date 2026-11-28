import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";

const unitOf = (minutes: number): readonly [Intl.RelativeTimeFormatUnit, number] => {
  if (minutes < 60) return ["minute", minutes];
  if (minutes < 1440) return ["hour", Math.floor(minutes / 60)];
  return ["day", Math.floor(minutes / 1440)];
};

/** "12 min ago", "just now": the locale's own words, from whole minutes. */
export const sinceLabel = (at: number, now: number, locale: string, t: T): string => {
  const minutes = Math.floor((now - at) / 60_000);
  if (minutes < 1) return t("scan.dock.justNow");
  const [unit, value] = unitOf(minutes);
  return new Intl.RelativeTimeFormat(locale, { numeric: "auto", style: "short" }).format(
    -value,
    unit,
  );
};
