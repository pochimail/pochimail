import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";
import type { Action, KindRow, Month, Says } from "./documents-view.ts";

export function saysText(t: T, says: Says, mailbox: string): string {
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
    case "finding":
      return t("documents.says.finding", { count: says.count });
    case "unsaved":
      return t("documents.says.unsaved", { count: says.count, mailbox });
    case "choose-folder":
      return t("documents.says.chooseFolder", { count: says.count, mailbox });
    case "small-pictures":
      return t("documents.says.smallPictures", { count: says.count, small: says.small });
    case "all-saved":
      return t("documents.says.allSaved", { count: says.count });
    case "saved":
      return t("documents.says.saved", { count: says.count, mailbox });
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
    case "folder-gone":
      return t("documents.says.folderGone");
  }
}

export function leadText(t: T, says: Says): string | undefined {
  if (says.kind !== "small-pictures") return undefined;
  return t("documents.says.smallPictures.lead", { left: says.count - says.small });
}

export function actionText(t: T, action: Exclude<Action, "none">, says: Says, unsaved: number) {
  switch (action) {
    case "save":
      return t("documents.save", { count: unsaved });
    case "hide":
      return t("documents.other.hide", { count: says.kind === "small-pictures" ? says.small : 0 });
    case "choose-folder":
      return t("documents.folder.choose");
    case "choose-again":
      return t("documents.default.again");
    case "retry":
    case "retry-save":
      return t("documents.retry");
  }
}

export function destinationText(t: T, destination: KindRow["destination"]): string {
  if (destination === null) return t("documents.default.none");
  if (destination.own) return t("documents.folder.current", { folder: destination.folder });
  return t("documents.folder.default");
}

export function shortMonthNames(locale: string): string[] {
  const format = new Intl.DateTimeFormat(locale, { month: "short", timeZone: "UTC" });
  return Array.from({ length: 12 }, (_, month) =>
    format.format(new Date(Date.UTC(2026, month, 1))),
  );
}

export function monthOfYear(locale: string, year: string, month: number): string {
  return new Intl.DateTimeFormat(locale, {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(Number(year), month - 1, 1)));
}

export function markText(
  t: T,
  locale: string,
  year: string,
  mailbox: string,
  month: Month,
): string {
  const name = monthOfYear(locale, year, month.month);
  if (month.state === "none") return t("documents.months.mark.none", { month: name });
  if (month.state === "saved")
    return t("documents.months.mark.saved", { month: name, count: month.count });
  return t("documents.months.mark.missing", {
    month: name,
    count: month.count,
    missing: month.count - month.saved,
    mailbox,
  });
}
