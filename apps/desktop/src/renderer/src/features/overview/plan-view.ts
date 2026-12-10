import { CLEANING_FILTER, type CleanableLabel } from "@pochimail/cleanup/policies/labels";
import type { ReviewFilter } from "@pochimail/cleanup/policies/review-filters";
import type { OverviewData } from "./overview-state.ts";

export type PlanItem =
  | {
      readonly kind: "attention";
      readonly id: "waiting";
      readonly count: number;
      readonly oldestDays: number;
    }
  | {
      readonly kind: "attention";
      readonly id: "deadlines" | "important";
      readonly count: number;
    }
  | {
      readonly kind: "cleanup";
      readonly id: CleanableLabel;
      readonly count: number;
      readonly size: number;
    };

type AttentionItem = Extract<PlanItem, { kind: "attention" }>;
export type AttentionFilter = AttentionItem["id"];

export type PochiLine =
  | { readonly kind: "first"; readonly emails: number }
  | { readonly kind: "lead"; readonly item: PlanItem }
  | { readonly kind: "sorting"; readonly emails: number }
  | { readonly kind: "reading"; readonly read: number; readonly found: number }
  | { readonly kind: "checking" }
  | { readonly kind: "quiet" };

export type Today = {
  readonly line: PochiLine;
  readonly lead: PlanItem | undefined;
  readonly items: readonly PlanItem[];
};

const CLEANUP_ORDER: readonly ReviewFilter[] = ["delete", "archive", "unsubscribe"];
const orderOf = (id: CleanableLabel): number => CLEANUP_ORDER.indexOf(CLEANING_FILTER[id]);

export const planItems = (data: OverviewData): PlanItem[] => {
  const attention: AttentionItem[] = [];
  if (data.waiting > 0)
    attention.push({
      kind: "attention",
      id: "waiting",
      count: data.waiting,
      oldestDays: data.oldestWaitingDays,
    });
  for (const [id, count] of [
    ["deadlines", data.deadlines],
    ["important", data.important],
  ] as const)
    if (count > 0) attention.push({ kind: "attention", id, count });
  const cleanups = data.cleanable
    .filter((item) => item.count > 0)
    .map(
      (item): Extract<PlanItem, { kind: "cleanup" }> => ({
        kind: "cleanup",
        id: item.category,
        count: item.count,
        size: item.size,
      }),
    )
    .sort((a, b) => orderOf(a.id) - orderOf(b.id));
  return [...attention, ...cleanups];
};

export const todayPlan = (
  data: OverviewData,
  context: {
    readonly returning: boolean;
    readonly scanning: boolean;
    readonly read: number;
    readonly unsorted: number;
    readonly sorted: number;
  },
): Today => {
  const all = planItems(data);
  if (context.scanning && (context.unsorted > 0 || !context.returning))
    return {
      line: { kind: "reading", read: context.read, found: all.length },
      lead: undefined,
      items: all,
    };
  if (context.unsorted > 0)
    return { line: { kind: "sorting", emails: context.unsorted }, lead: undefined, items: all };
  const lead = context.returning
    ? (all.find((item) => item.kind === "attention") ?? all[0])
    : (all.find((item) => item.kind === "cleanup") ?? all[0]);
  if (lead === undefined)
    return { line: { kind: context.scanning ? "checking" : "quiet" }, lead, items: [] };
  return {
    line: context.returning
      ? { kind: "lead", item: lead }
      : { kind: "first", emails: context.sorted },
    lead,
    items: all.filter((item) => item !== lead),
  };
};

export type PochiMood = "idle" | "thinking" | "sleepy" | "celebrate";

export const pochiState = (line: PochiLine): PochiMood => {
  if (line.kind === "quiet") return "sleepy";
  if (line.kind === "checking" || line.kind === "sorting" || line.kind === "reading")
    return "thinking";
  return "idle";
};
