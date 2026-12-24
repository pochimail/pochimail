import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";
import type { ScanLineView, ScanLineWords } from "./scan-line-view.ts";
import { sinceLabel } from "./since-label.ts";

const MINUTE_MS = 60_000;

const clockTime = (at: number, locale: string): string =>
  new Intl.DateTimeFormat(locale, { timeStyle: "short" }).format(
    Math.ceil(at / MINUTE_MS) * MINUTE_MS,
  );

export const scanWords = (words: ScanLineWords, now: number, locale: string, t: T): string => {
  switch (words.kind) {
    case "never":
      return t("scan.line.never");
    case "checked":
      return t("scan.line.checked", { when: sinceLabel(words.at, now, locale, t) });
    case "done": {
      const when = sinceLabel(words.at, now, locale, t);
      return words.fresh === 0
        ? t("scan.line.checked", { when })
        : t("scan.line.done", { when, count: words.fresh });
    }
    case "checking":
      return t("scan.line.checking");
    case "reading":
      return t("scan.line.reading");
    case "paused":
      return t("scan.line.paused");
    case "offline":
      return t("scan.line.offline");
    case "waiting":
      return t("scan.line.waiting", { time: clockTime(words.until, locale) });
    case "failed":
      return t(`scan.line.reason.${words.reason}`);
  }
};

export const readWords = (count: NonNullable<ScanLineView["count"]>, t: T): string =>
  count.total === null
    ? t("scan.line.readSoFar", { processed: count.processed })
    : t("scan.line.readOf", { processed: count.processed, total: count.total });
