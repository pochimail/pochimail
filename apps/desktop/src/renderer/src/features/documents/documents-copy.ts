import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";
import type { Month, MonthState, Says } from "./documents-view.ts";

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

/** The month names, January first, in the person's language: J F M A M J J A S O N D narrow in English. */
export function monthNames(locale: string, width: "narrow" | "long"): string[] {
  const format = new Intl.DateTimeFormat(locale, { month: width, timeZone: "UTC" });
  return Array.from({ length: 12 }, (_, month) =>
    format.format(new Date(Date.UTC(2026, month, 1))),
  );
}

/** A strip in words, months named: "2026 by month. Saved: January and March. Only in Gmail: no month." */
export function monthsSummary(months: readonly Month[], year: string, locale: string, t: T) {
  const names = monthNames(locale, "long");
  const list = new Intl.ListFormat(locale, { type: "conjunction" });
  const named = (state: MonthState) => {
    const those = months.filter((each) => each.state === state);
    return those.length === 0
      ? t("documents.months.noMonth")
      : list.format(those.map((each) => names[each.month - 1] ?? ""));
  };
  return t("documents.months.summary", { year, saved: named("saved"), missing: named("missing") });
}
