import { localeFromLanguages } from "@pochimail/ui/i18n/locale.ts";
import type { UserLocale } from "@pochimail/ui/i18n/messages.ts";
import type { Page } from "./site.ts";

type HeadInput = {
  readonly base: string;
  readonly locale: UserLocale;
  readonly page: Page;
  readonly alternates: Readonly<Record<UserLocale, string>>;
};

/* The functions below run in the visitor's browser as their own text: they can use nothing from this module. */
const storage = () => {
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
};

/* The theme control and the menus, set up before the first paint. */
function controls(stored: typeof storage): void {
  const root = document.documentElement;
  /* System, light or dark, as in the app; a picked theme is remembered. */
  const themeKey = "pochimail.theme";
  const dark = matchMedia("(prefers-color-scheme: dark)");
  let theme = stored()?.getItem(themeKey) ?? "system";
  if (theme !== "light" && theme !== "dark") theme = "system";
  const paint = () =>
    root.classList.toggle("dark", theme === "dark" || (theme === "system" && dark.matches));
  paint();
  dark.addEventListener("change", paint);
  const choices = () => [...document.querySelectorAll<HTMLElement>("[data-theme-choice]")];
  const showChoice = () => {
    for (const choice of choices()) {
      const checked = choice.dataset.themeChoice === theme;
      choice.setAttribute("aria-checked", String(checked));
      choice.dataset.state = checked ? "checked" : "unchecked";
      choice.tabIndex = checked ? 0 : -1;
      choice.parentElement?.setAttribute("tabindex", "-1");
    }
  };
  const pick = (next: string) => {
    theme = next;
    try {
      stored()?.setItem(themeKey, next);
    } catch {
      /* Not remembered: the page still changes. */
    }
    paint();
    showChoice();
  };
  document.addEventListener("DOMContentLoaded", showChoice);
  /* A menu closes like the app's: on a click outside it, or on Escape. */
  const closeMenus = (inside?: Node) => {
    for (const menu of document.querySelectorAll("details[open]"))
      if (!(inside && menu.contains(inside))) menu.removeAttribute("open");
  };
  /* Arrows move the theme choice, as in the app's radio group. */
  const STEPS: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closeMenus();
    const all = choices();
    const at = all.indexOf(event.target as HTMLElement);
    const step = STEPS[event.key];
    if (at < 0 || step === undefined) return;
    event.preventDefault();
    const next = all[(at + step + all.length) % all.length];
    next?.focus();
    pick(next?.dataset.themeChoice ?? theme);
  });
  document.addEventListener("click", (event) => {
    closeMenus(event.target as Node);
    const choice = (event.target as Element).closest<HTMLElement>("[data-theme-choice]");
    if (choice?.dataset.themeChoice) pick(choice.dataset.themeChoice);
  });
}

/* The visitor's system and language. */
function beforePaint(
  input: HeadInput,
  preferred: (languages: readonly string[]) => string,
  stored: typeof storage,
): void {
  const root = document.documentElement;
  const { userAgent, platform, maxTouchPoints } = navigator;
  const touchMac = /Mac/.test(platform) && maxTouchPoints > 1;
  if (/iPhone|iPad|Android|Mobile/i.test(userAgent) || touchMac) root.dataset.os = "phone";
  else if (/Win/.test(platform)) root.dataset.os = "windows";
  else if (/Linux/.test(platform)) root.dataset.os = "linux";
  else if (/Mac/.test(platform)) root.dataset.os = "mac";

  /* A language picked in the switcher is remembered and always wins over detection. */
  const key = "pochimail.lang";
  const picked = new URLSearchParams(location.search).get("lang");
  if (picked !== null) {
    try {
      stored()?.setItem(key, picked);
    } catch {
      return;
    }
    return;
  }
  if (input.locale !== "en") return;
  /* The one 404 page Pages serves also answers for /fr/ and /ja/ addresses. */
  const fromPath =
    input.page === "notFound" ? location.pathname.slice(input.base.length).split("/")[0] : "";
  const internal = document.referrer.startsWith(`${location.origin}${input.base}`);
  const wanted = [
    fromPath,
    stored()?.getItem(key),
    internal ? input.locale : preferred(navigator.languages),
  ].find((code): code is UserLocale => Object.keys(input.alternates).includes(code ?? ""));
  if (wanted !== undefined && wanted !== input.locale)
    location.replace(`${input.alternates[wanted]}${location.hash}`);
}

export const headScript = (input: HeadInput): string =>
  `(${controls})(${storage});(${beforePaint})(${JSON.stringify(input)},${localeFromLanguages},${storage})`;
