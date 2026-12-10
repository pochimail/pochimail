import { localeFromLanguages } from "@pochimail/ui/i18n/locale.ts";
import type { UserLocale } from "@pochimail/ui/i18n/messages.ts";
import { useSyncExternalStore } from "react";

const appLocale = (): UserLocale => localeFromLanguages(navigator.languages);

const subscribe = (onChange: () => void): (() => void) => {
  window.addEventListener("languagechange", onChange);
  return () => window.removeEventListener("languagechange", onChange);
};

export const useAppLocale = (): UserLocale => useSyncExternalStore(subscribe, appLocale);
