import { t } from "@pochimail/ui/i18n/format.ts";
import type { MessageKey, MessageValues } from "@pochimail/ui/i18n/messages.ts";

export const copy = <K extends MessageKey>(key: K, values?: MessageValues<K>): string =>
  t(key, values, { locale: "en" });
