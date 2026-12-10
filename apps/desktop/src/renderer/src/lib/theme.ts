import type { Theme } from "#shared/settings.ts";

const darkScheme = "(prefers-color-scheme: dark)";

export const prefersDark = (): boolean =>
  typeof window.matchMedia === "function" && window.matchMedia(darkScheme).matches;

export const resolveTheme = (theme: Theme, systemDark: boolean): "light" | "dark" =>
  theme === "dark" || (theme === "system" && systemDark) ? "dark" : "light";

export const subscribeSystemDark = (onChange: () => void): (() => void) => {
  const query = typeof window.matchMedia === "function" ? window.matchMedia(darkScheme) : undefined;
  query?.addEventListener("change", onChange);
  return () => query?.removeEventListener("change", onChange);
};

export const applyTheme = (theme: Theme): void => {
  document.documentElement.classList.toggle("dark", resolveTheme(theme, prefersDark()) === "dark");
};

export const followSystemTheme = (theme: Theme = "system"): (() => void) => {
  applyTheme(theme);
  const query = typeof window.matchMedia === "function" ? window.matchMedia(darkScheme) : undefined;
  const onChange = (): void => applyTheme(theme);
  query?.addEventListener("change", onChange);
  return () => query?.removeEventListener("change", onChange);
};
