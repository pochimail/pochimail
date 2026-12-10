import type { Locale, UserLocale } from "./messages.ts";

export const localeFromLanguages = (languages: readonly string[] | undefined): UserLocale => {
  for (const tag of languages ?? []) {
    const language = tag.toLowerCase().split(/[-_]/u)[0];
    if (language === "en" || language === "fr" || language === "ja") return language;
  }
  return "en";
};

const DEVICE_LABEL: Readonly<Record<UserLocale, string>> = {
  en: "device",
  fr: "appareil",
  ja: "デバイス",
};

export const deviceLabel = (device: string, locale: Locale): string =>
  device === "device" ? DEVICE_LABEL[locale === "pseudo" ? "en" : locale] : device;
