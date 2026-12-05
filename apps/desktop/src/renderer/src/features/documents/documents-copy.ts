import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";
import type { Says } from "./documents-view.ts";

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

/** The narrow month names, January first, in the person's language: J F M A M J J A S O N D in English. */
export function monthLetters(locale: string): string[] {
  const format = new Intl.DateTimeFormat(locale, { month: "narrow", timeZone: "UTC" });
  return Array.from({ length: 12 }, (_, month) =>
    format.format(new Date(Date.UTC(2026, month, 1))),
  );
}
