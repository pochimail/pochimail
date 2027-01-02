import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";
import type { PageState } from "#renderer/lib/page-state.ts";
import type { Action, KindRow, Pochi, Says } from "./documents-view.ts";

export function saysText(t: T, says: Says): string {
  switch (says.kind) {
    case "loading":
      return t("documents.loading");
    case "error":
      return t("documents.says.error");
    case "empty":
      return t("documents.says.empty");
    case "reading":
      return t("documents.says.reading", { count: says.unread });
    case "finding":
      return t("documents.says.finding", { count: says.count });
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
    case "folder-gone":
      return t("documents.says.folderGone");
  }
}

/** Pochi's words on the library as the banner's state. */
export function pochiState(
  pochi: Pochi,
  acting: {
    readonly unsaved: number;
    readonly busy: boolean;
    readonly handlers: Record<Exclude<Action, "none">, () => void>;
  },
  t: T,
): PageState {
  const { action } = pochi;
  return {
    pose: pochi.state,
    title: saysText(t, pochi.says),
    action:
      action === "none"
        ? undefined
        : {
            label: actionText(t, action, acting.unsaved),
            run: acting.handlers[action],
            disabled: acting.busy,
          },
  };
}

export function actionText(t: T, action: Exclude<Action, "none">, unsaved: number) {
  switch (action) {
    case "save":
      return t("documents.save", { count: unsaved });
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

export function monthOfYear(locale: string, month: string): string {
  return new Intl.DateTimeFormat(locale, {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${month}-01T00:00:00Z`));
}

export function fullDayOf(locale: string, at: string): string {
  return new Intl.DateTimeFormat(locale, { dateStyle: "long", timeZone: "UTC" }).format(
    new Date(at),
  );
}

export function dayOf(locale: string, at: string): string {
  return new Intl.DateTimeFormat(locale, {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(new Date(at));
}
