const formats = new Map<string, Intl.NumberFormat>();

function formatterFor(locale: string | undefined, options: Intl.NumberFormatOptions) {
  const key = `${locale ?? ""}:${JSON.stringify(options)}`;
  const cached = formats.get(key);
  if (cached) return cached;
  const format = new Intl.NumberFormat(locale, options);
  formats.set(key, format);
  return format;
}

const COMPACT_FROM = 10_000;

/** A count that fits in a box: grouped below 10,000 ("9,999"), compact from there ("12.9K", "1.2M"). */
export function formatCount(value: number, locale?: string): string {
  const compact = Math.abs(value) >= COMPACT_FROM;
  return formatterFor(
    locale,
    compact ? { notation: "compact", maximumFractionDigits: 1 } : {},
  ).format(value);
}

/** A 0 to 100 progress as a percentage, rounded down so it never claims to be done early ("99%"). */
export function formatPercent(value: number, locale?: string): string {
  const whole = Math.floor(Math.min(100, Math.max(0, Number.isFinite(value) ? value : 0)));
  return formatterFor(locale, { style: "percent" }).format(whole / 100);
}
