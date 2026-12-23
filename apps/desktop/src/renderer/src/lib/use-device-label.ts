import { useLocale } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { deviceLabel } from "@pochimail/ui/i18n/locale.ts";

export function useDeviceLabel(): string {
  return deviceLabel(useLocale());
}
