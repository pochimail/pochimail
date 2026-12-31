import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { moveCopy } from "#renderer/lib/move-copy.ts";
import { sizeLabel } from "#renderer/lib/size-label.ts";
import type { PlanItem, PochiLine, Today } from "./plan-view.ts";

export type RowCopy = {
  readonly sentence: string;
  readonly reason?: string;
  readonly action: string;
};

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
        action: t("overview.see.deadlines"),
      };
    case "important":
      return {
        sentence: t("overview.important.title", { count: item.count }),
        action: t("overview.see.important"),
      };
    case "newsletter": {
      const move = moveCopy(item.move, t);
      return {
        sentence: move.title,
        ...(move.detail !== undefined && { reason: move.detail }),
        action: t("overview.see.newsletters"),
      };
    }
    case "promotion":
      return {
        sentence: moveCopy(item.move, t).title,
        action: t("overview.see.promotions"),
      };
    case "notification":
      return {
        sentence: moveCopy(item.move, t).title,
        action: t("overview.see.alerts"),
      };
  }
};

const sizeOf = (item: PlanItem, t: T): string | undefined =>
  item.kind === "cleanup" && item.move.sizeBytes ? sizeLabel(item.move.sizeBytes, t) : undefined;

export type HeadlineCopy = {
  readonly title: string;
  readonly action:
    | { readonly label: string; readonly note: string | undefined; readonly target: PlanItem }
    | undefined;
};

const titleOf = (line: PochiLine, t: T): string => {
  switch (line.kind) {
    case "first":
      return t("overview.pochi.first.title", { count: line.emails });
    case "lead":
      return rowCopy(line.item, t).sentence;
    case "sorting":
      return t("overview.pochi.sorting.title", { count: line.emails });
    case "reading":
      return t("overview.pochi.reading.title", { read: line.read, found: line.found });
    case "queued":
      return t("scan.line.queued");
    case "checking":
      return t("overview.pochi.checking.title");
    case "quiet":
      return t("overview.pochi.quiet.title");
  }
};

export const headlineCopy = ({ line, lead }: Today, t: T): HeadlineCopy => {
  const title = titleOf(line, t);
  if (lead === undefined) return { title, action: undefined };
  const copy = rowCopy(lead, t);
  const said = line.kind === "first" ? copy.sentence : copy.reason;
  const facts = [said, sizeOf(lead, t)].filter((part) => part !== undefined);
  return {
    title,
    action: {
      label: copy.action,
      target: lead,
      note: facts.length === 0 ? undefined : facts.join(t("list.separator")),
    },
  };
};
