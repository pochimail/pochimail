import type { UserLocale } from "@pochimail/ui/i18n/messages.ts";
import type { SiteKey } from "./messages/en.ts";
import { en } from "./messages/en.ts";
import { fr } from "./messages/fr.ts";
import { ja } from "./messages/ja.ts";

const catalogs: Readonly<Record<UserLocale, Readonly<Record<SiteKey, string>>>> = { en, fr, ja };

/** The site's own copy, kept apart from the app's catalogs. `{name}` placeholders are filled from `values`. */
export const t = (
  locale: UserLocale,
  key: SiteKey,
  values: Readonly<Record<string, string>> = {},
): string =>
  catalogs[locale][key].replace(/\{(\w+)\}/g, (match, name: string) => values[name] ?? match);
