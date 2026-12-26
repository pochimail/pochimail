import { localeFromLanguages } from "@pochimail/ui/i18n/locale.ts";
import type { UserLocale } from "@pochimail/ui/i18n/messages.ts";
import type { Page } from "./site.ts";

type HeadInput = {
  readonly base: string;
  readonly locale: UserLocale;
  readonly page: Page;
  readonly alternates: Readonly<Record<UserLocale, string>>;
};

/* Runs in the visitor's browser before the first paint, as the text of the function: it can use nothing from this module. */
function beforePaint(input: HeadInput, preferred: (languages: readonly string[]) => string): void {
  const root = document.documentElement;
  const dark = matchMedia("(prefers-color-scheme: dark)");
  let forced: boolean | undefined;
  const paint = () => root.classList.toggle("dark", forced ?? dark.matches);
  paint();
  dark.addEventListener("change", paint);
  /* A menu closes like the app's: on a click outside it, or on Escape. */
  const closeMenus = (inside?: Node) => {
    for (const menu of document.querySelectorAll("details[open]"))
      if (!(inside && menu.contains(inside))) menu.removeAttribute("open");
  };
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closeMenus();
  });
  document.addEventListener("click", (event) => {
    closeMenus(event.target as Node);
    if (!(event.target as Element).closest("[data-theme-toggle]")) return;
    forced = !root.classList.contains("dark");
    paint();
  });

  const { userAgent, platform, maxTouchPoints } = navigator;
  const touchMac = /Mac/.test(platform) && maxTouchPoints > 1;
  if (/iPhone|iPad|Android|Mobile/i.test(userAgent) || touchMac) root.dataset.os = "phone";
  else if (/Win/.test(platform)) root.dataset.os = "windows";
  else if (/Linux/.test(platform)) root.dataset.os = "linux";
  else if (/Mac/.test(platform)) root.dataset.os = "mac";

  const storage = () => {
    try {
      return window.localStorage;
    } catch {
      return undefined;
    }
  };
  /* A language picked in the switcher is remembered and always wins over detection. */
  const key = "pochimail.lang";
  const picked = new URLSearchParams(location.search).get("lang");
  if (picked !== null) {
    try {
      storage()?.setItem(key, picked);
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
    storage()?.getItem(key),
    internal ? input.locale : preferred(navigator.languages),
  ].find((code): code is UserLocale => Object.keys(input.alternates).includes(code ?? ""));
  if (wanted !== undefined && wanted !== input.locale)
    location.replace(`${input.alternates[wanted]}${location.hash}`);
}

export const headScript = (input: HeadInput): string =>
  `(${beforePaint})(${JSON.stringify(input)},${localeFromLanguages})`;
