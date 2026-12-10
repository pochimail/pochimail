import { USER_LOCALES, type UserLocale } from "@pochimail/ui/i18n/messages.ts";

export const BASE_PATH = "/pochimail/";
export const PAGES = ["home", "privacy"] as const;
export type Page = (typeof PAGES)[number];

export const LANGUAGE_NAMES: Readonly<Record<UserLocale, string>> = {
  en: "English",
  fr: "Français",
  ja: "日本語",
};

export const pagePath = (locale: UserLocale, page: Page): string =>
  `${BASE_PATH}${locale === "en" ? "" : `${locale}/`}${page === "privacy" ? "privacy/" : ""}`;

export const pageDir = (locale: UserLocale, page: Page): string =>
  pagePath(locale, page).slice(BASE_PATH.length);

export { USER_LOCALES };
