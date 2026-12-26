import { USER_LOCALES, type UserLocale } from "@pochimail/ui/i18n/messages.ts";

export const BASE_PATH = "/pochimail/";
export const PAGES = ["home", "privacy", "notFound"] as const;
export type Page = (typeof PAGES)[number];

export const LANGUAGE_NAMES: Readonly<Record<UserLocale, string>> = {
  en: "English",
  fr: "Français",
  ja: "日本語",
};

const PAGE_PATHS: Readonly<Record<Page, string>> = {
  home: "",
  privacy: "privacy/",
  notFound: "404.html",
};

export const pagePath = (locale: UserLocale, page: Page): string =>
  `${BASE_PATH}${locale === "en" ? "" : `${locale}/`}${PAGE_PATHS[page]}`;

export const pageFile = (locale: UserLocale, page: Page): string => {
  const path = pagePath(locale, page).slice(BASE_PATH.length);
  return path === "" || path.endsWith("/") ? `${path}index.html` : path;
};

export { USER_LOCALES };
