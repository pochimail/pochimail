import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";

const GB = 1e9;
const MB = 1e6;
const KB = 1e3;

/** Bytes to whole-or-one-decimal units for the locale-formatted size keys (#114). */
const toGb = (bytes: number): number => Math.round((bytes / GB) * 10) / 10;
const toMb = (bytes: number): number => Math.round((bytes / MB) * 10) / 10;
/** Under 0.1 MB a size reads in whole kB, at least 1 so a nonzero size never claims to be zero. */
const UNDER_MB_BYTES = 100 * KB;

/** One locale-formatted size: the unit follows the rounded value, not the raw byte count. */
export const sizeLabel = (bytes: number, t: T): string => {
  const gb = toGb(bytes);
  if (gb >= 1) return t("overview.size.gb", { size: gb });
  if (bytes > 0 && bytes < UNDER_MB_BYTES)
    return t("overview.size.kb", { size: Math.max(1, Math.round(bytes / KB)) });
  return t("overview.size.mb", { size: toMb(bytes) });
};
