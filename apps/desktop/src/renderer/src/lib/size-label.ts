import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";

const GB = 1e9;
const MB = 1e6;

const toGb = (bytes: number): number => Math.round((bytes / GB) * 10) / 10;
const toMb = (bytes: number): number => Math.round((bytes / MB) * 10) / 10;
const isUnderTenthMb = (bytes: number, mb: number): boolean => bytes > 0 && mb < 0.1;

export const sizeLabel = (bytes: number, t: T): string => {
  const gb = toGb(bytes);
  if (gb >= 1) return t("overview.size.gb", { size: gb });
  const mb = toMb(bytes);
  return isUnderTenthMb(bytes, mb)
    ? t("overview.size.underTenthMb")
    : t("overview.size.mb", { size: mb });
};
