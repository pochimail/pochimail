import { createContext, type ReactNode, useContext, useLayoutEffect, useMemo } from "react";
import { getLocale, setLocale, t } from "./format.ts";
import type { MessageKey, MessageValues, UserLocale } from "./messages.ts";

const LocaleContext = createContext<UserLocale | undefined>(undefined);

export function I18nProvider({
  locale,
  children,
}: {
  readonly locale: UserLocale;
  readonly children: ReactNode;
}) {
  useLayoutEffect(() => {
    setLocale(locale);
    document.documentElement.lang = locale;
  }, [locale]);
  return <LocaleContext value={locale}>{children}</LocaleContext>;
}

export type T = <K extends MessageKey>(key: K, values?: MessageValues<K>) => string;

export function useT(): T {
  const locale = useContext(LocaleContext);
  return useMemo<T>(
    () => (key, values) => (locale === undefined ? t(key, values) : t(key, values, { locale })),
    [locale],
  );
}

export function useLocale(): UserLocale {
  const locale = useContext(LocaleContext);
  return locale ?? getLocale();
}
