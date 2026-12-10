import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { sizeLabel } from "#renderer/lib/size-label.ts";
import type { PlanItem, PochiLine, Today } from "./plan-view.ts";

export type RowCopy = {
  readonly sentence: string;
  readonly reason: string;
  readonly action: string;
};

/** The words of one plan row: what, how many (in the sentence), why, and the one action. */
export const rowCopy = (item: PlanItem, t: T): RowCopy => {
  switch (item.id) {
    case "waiting":
      return {
        sentence: t("overview.waiting.title", { count: item.count }),
        reason: t("overview.waiting.detail", { days: item.oldestDays }),
        action: t("overview.see.waiting"),
      };
    case "deadlines":
      return {
        sentence: t("overview.deadlines.title", { count: item.count }),
        reason: t("overview.deadlines.detail"),
        action: t("overview.see.deadlines"),
      };
    case "important":
      return {
        sentence: t("overview.important.title", { count: item.count }),
        reason: t("overview.important.detail"),
        action: t("overview.see.important"),
      };
    case "newsletter":
      return {
        sentence: t("overview.rec.newsletters.sentence", { count: item.count }),
        reason: t("overview.rec.newsletters.reason"),
        action: t("overview.see.newsletters"),
      };
    case "promotion":
      return {
        sentence: t("overview.rec.promotions.sentence", { count: item.count }),
        reason: t("overview.rec.promotions.reason"),
        action: t("overview.see.promotions"),
      };
    case "notification":
      return {
        sentence: t("overview.rec.notifications.sentence", { count: item.count }),
        reason: t("overview.rec.notifications.reason"),
        action: t("overview.see.alerts"),
      };
  }
};

/** What a row says it frees: a clean-up with a known size. */
export const sizeOf = (item: PlanItem, t: T): string | undefined =>
  item.kind === "cleanup" && item.size > 0 ? sizeLabel(item.size, t) : undefined;

export type HeadlineCopy = {
  readonly title: string;
  readonly detail: string | undefined;
  /** The one button and the words beside it; absent when Pochi points to nothing. */
  readonly action:
    | { readonly label: string; readonly note: string; readonly target: PlanItem }
    | undefined;
};

/** Pochi's count while a scan runs; Overview rolls `read` up as the scan goes, so every frame says the same sentence. */
export const readingTitle = (read: number, found: number, t: T): string =>
  t("overview.pochi.reading.title", { read, found });

const titleOf = (line: PochiLine, t: T): { title: string; detail?: string } => {
  switch (line.kind) {
    case "first":
      return {
        title: t("overview.pochi.first.title", { count: line.emails }),
        detail: t("overview.pochi.first.detail"),
      };
    case "lead":
      return { title: rowCopy(line.item, t).sentence };
    case "sorting":
      return {
        title: t("overview.pochi.sorting.title", { count: line.emails }),
        detail: t("overview.pochi.checking.detail"),
      };
    case "reading":
      return {
        title: readingTitle(line.read, line.found, t),
        detail: t("overview.pochi.checking.detail"),
      };
    case "checking":
      return {
        title: t("overview.pochi.checking.title"),
        detail: t("overview.pochi.checking.detail"),
      };
    case "quiet":
      return { title: t("overview.pochi.quiet.title"), detail: t("overview.pochi.quiet.detail") };
  }
};

/**
 * Pochi's sentence and her one action. Leading with a row, her sentence is the row's and the note its reason; on the
 * first visit the note names the row her button opens.
 */
export const headlineCopy = ({ line, lead }: Today, t: T): HeadlineCopy => {
  const { title, detail } = titleOf(line, t);
  if (lead === undefined) return { title, detail, action: undefined };
  const copy = rowCopy(lead, t);
  const size = sizeOf(lead, t);
  const said = line.kind === "first" ? copy.sentence : copy.reason;
  return {
    title,
    detail,
    action: {
      label: copy.action,
      target: lead,
      note: size === undefined ? said : t("overview.lead.note", { reason: said, size }),
    },
  };
};
