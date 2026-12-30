import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";

const GB = 1e9;
const MB = 1e6;
const KB = 1e3;
const UNDER_MB_BYTES = 100 * KB;

const toGb = (bytes: number): number => Math.round((bytes / GB) * 10) / 10;
const toMb = (bytes: number): number => Math.round((bytes / MB) * 10) / 10;

export const sizeLabel = (bytes: number, t: T): string => {
  const gb = toGb(bytes);
  if (gb >= 1) return t("overview.size.gb", { size: gb });
  if (bytes < UNDER_MB_BYTES)
    return t("overview.size.kb", { size: bytes > 0 ? Math.max(1, Math.round(bytes / KB)) : 0 });
  return t("overview.size.mb", { size: toMb(bytes) });
};
