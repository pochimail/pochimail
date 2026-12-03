import { USER_LOCALES, type UserLocale } from "@pochimail/ui/i18n/messages.ts";

/** Where GitHub Pages serves the site. The one place it is written; every link and asset starts from it. */
export const BASE_PATH = "/pochimail/";
export const PAGES = ["home", "privacy"] as const;
export type Page = (typeof PAGES)[number];

/** The language names stay in their own language: a reader who cannot read the page must still find theirs. */
export const LANGUAGE_NAMES: Readonly<Record<UserLocale, string>> = {
  en: "English",
  fr: "Français",
  ja: "日本語",
};

/** English keeps the original URLs (`/pochimail/`, `/pochimail/privacy/`, which Google OAuth links to); the others live under their code. */
export const pagePath = (locale: UserLocale, page: Page): string =>
  `${BASE_PATH}${locale === "en" ? "" : `${locale}/`}${page === "privacy" ? "privacy/" : ""}`;

/** The folder a page is written to, relative to the site root. */
export const pageDir = (locale: UserLocale, page: Page): string =>
  pagePath(locale, page).slice(BASE_PATH.length);

export { USER_LOCALES };
