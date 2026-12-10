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

export function formatCount(value: number, locale?: string): string {
  const compact = Math.abs(value) >= COMPACT_FROM;
  return formatterFor(
    locale,
    compact ? { notation: "compact", maximumFractionDigits: 1 } : {},
  ).format(value);
}
