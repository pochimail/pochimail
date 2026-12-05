import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";
import type { ScanLineView, ScanLineWords } from "./scan-line-view.ts";
import { sinceLabel } from "./since-label.ts";

/** The one set of scan words: the sidebar's status line and its progress bar say the same thing, in the same words. */
export const scanWords = (words: ScanLineWords, now: number, locale: string, t: T): string => {
  switch (words.kind) {
    case "never":
      return t("scan.line.never");
    case "checked":
      return t("scan.line.checked", { when: sinceLabel(words.at, now, locale, t) });
    case "done":
      return t("scan.line.done", { count: words.count });
    case "reading":
      return t("scan.line.reading");
    case "paused":
      return t("scan.line.paused");
    case "offline":
      return t("scan.line.offline");
    case "failed":
      return t(`scan.line.reason.${words.reason}`);
  }
};

/** The emails a live scan has read: "2,016 of 4,800", or "2,016" until every account knows its total. */
export const readWords = (count: NonNullable<ScanLineView["count"]>, t: T): string =>
  count.total === null
    ? t("scan.line.readSoFar", { processed: count.processed })
    : t("scan.line.readOf", { processed: count.processed, total: count.total });
