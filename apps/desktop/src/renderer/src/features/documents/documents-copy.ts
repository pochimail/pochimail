import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";
import type { KindRow, Month, Says } from "./documents-view.ts";

/** What Pochi says, in words: the page writes it once and places it in the header. */
export function saysText(t: T, says: Says): string {
  switch (says.kind) {
    case "loading":
      return t("documents.loading");
    case "error":
      return t("documents.says.error");
    case "no-account":
      return t("documents.says.noAccount");
    case "empty":
      return t("documents.says.empty");
    case "reading":
      return t("documents.says.reading", { count: says.unread });
    case "unsaved":
      return t("documents.says.unsaved", { count: says.count });
    case "choose-folder":
      return t("documents.says.chooseFolder", { count: says.count });
    case "all-saved":
      return t("documents.says.allSaved", { count: says.count });
    case "saved":
      return t("documents.says.saved", { count: says.count });
    case "saved-some":
      return t("documents.says.savedSome", { saved: says.saved, failed: says.failed });
    case "no-folder":
      return t("documents.says.noFolder");
    case "save-failed":
      return t("documents.says.failed");
    case "save-busy":
      return t("documents.says.busy");
    case "folder-failed":
      return t("documents.says.folderFailed");
  }
}

/** The last two folder names of a path, on any platform: "/Users/me/Documents/Pochimail" reads Documents › Pochimail. */
export const folderTrail = (path: string): string[] =>
  path
    .split(/[\\/]/u)
    .filter((name) => name !== "" && name !== "~")
    .slice(-2);

/** Where a kind's documents go, in words: its own folder, the default one, or none yet. */
export function destinationText(t: T, destination: KindRow["destination"]): string {
  if (destination === null) return t("documents.default.none");
  if (destination.own) return t("documents.folder.current", { folder: destination.folder });
  return t("documents.folder.default");
}

/** The short month names, January first, in the person's language: Jan Feb … Dec in English. */
export function shortMonthNames(locale: string): string[] {
  const format = new Intl.DateTimeFormat(locale, { month: "short", timeZone: "UTC" });
  return Array.from({ length: 12 }, (_, month) =>
    format.format(new Date(Date.UTC(2026, month, 1))),
  );
}

/** A month of a year in words: "March 2026". `month` is 1 for January. */
export function monthOfYear(locale: string, year: string, month: number): string {
  return new Intl.DateTimeFormat(locale, {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(Number(year), month - 1, 1)));
}

/** One mark in words, for its tooltip and its accessible name: "March 2026 · 2 documents · 1 only in Gmail". */
export function markText(t: T, locale: string, year: string, month: Month): string {
  const name = monthOfYear(locale, year, month.month);
  if (month.state === "none") return t("documents.months.mark.none", { month: name });
  if (month.state === "saved")
    return t("documents.months.mark.saved", { month: name, count: month.count });
  return t("documents.months.mark.missing", {
    month: name,
    count: month.count,
    missing: month.count - month.saved,
  });
}
