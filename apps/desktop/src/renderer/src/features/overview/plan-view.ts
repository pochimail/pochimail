import type { EmailType } from "@pochimail/classification/model/email-type";
import { CLEANING_FILTER, type CleanableLabel } from "@pochimail/cleanup/policies/labels";
import type { ReviewFilter } from "../../lib/review-filter.ts";
import type { OverviewData } from "./overview-state.ts";

/** The list a plan row opens. A target holds no email id, so no message is pre-selected. */
export type ReviewTarget = {
  readonly category: EmailType;
  readonly review: ReviewFilter;
};

/** One row of Pochi's plan: mail that needs the person, or a clean-up Pochi recommends. */
export type PlanItem =
  | {
      readonly kind: "attention";
      readonly id: "waiting";
      readonly count: number;
      /** Age in days of the oldest email still waiting for a reply; 0 when unknown. */
      readonly oldestDays: number;
      readonly review: ReviewTarget;
    }
  | {
      readonly kind: "attention";
      readonly id: "deadlines" | "important";
      readonly count: number;
      readonly review: ReviewTarget;
    }
  | {
      readonly kind: "cleanup";
      readonly id: CleanableLabel;
      readonly count: number;
      /** Bytes the counted emails take; 0 when the provider reported none. */
      readonly size: number;
      readonly review: ReviewTarget;
    };

export type AttentionItem = Extract<PlanItem, { kind: "attention" }>;

/** Pochi's one sentence, with the number and the reason it speaks. */
export type PochiLine =
  | { readonly kind: "first"; readonly emails: number }
  | { readonly kind: "attention"; readonly lead: AttentionItem }
  | { readonly kind: "cleanup"; readonly emails: number }
  /** Mail is stored that the classifier has not typed yet: no verdict, quiet or otherwise, is true until it has. */
  | { readonly kind: "sorting"; readonly emails: number }
  | { readonly kind: "checking" }
  | { readonly kind: "quiet" };

export type Today = {
  readonly line: PochiLine;
  /** The first-time view's one "Start here"; absent once Pochi has done something. */
  readonly start: PlanItem | undefined;
  /** The ranked rows after `start`. Empty on a quiet day. */
  readonly items: readonly PlanItem[];
};

/** Cleanups in the order their action frees most: delete, then archive, then unsubscribe. */
const CLEANUP_ORDER: Record<ReviewFilter, number> = {
  delete: 0,
  archive: 1,
  unsubscribe: 2,
  waiting: 3,
  deadlines: 4,
  important: 5,
};

/** Mail that needs the person first, then the clean-ups Pochi recommends. The one ranking of the screen. */
export const planItems = (data: OverviewData): PlanItem[] => {
  const attention: AttentionItem[] = [];
  if (data.waiting > 0)
    attention.push({
      kind: "attention",
      id: "waiting",
      count: data.waiting,
      oldestDays: data.oldestWaitingDays,
      review: { category: "personal", review: "waiting" },
    });
  for (const [id, count] of [
    ["deadlines", data.deadlines],
    ["important", data.important],
  ] as const)
    if (count > 0)
      attention.push({
        kind: "attention",
        id,
        count,
        review: { category: "personal", review: id },
      });
  const cleanups = data.cleanable
    .filter((item) => item.count > 0)
    .map(
      (item): PlanItem => ({
        kind: "cleanup",
        id: item.category,
        count: item.count,
        size: item.size,
        review: { category: item.category, review: CLEANING_FILTER[item.category] },
      }),
    )
    .sort((a, b) => CLEANUP_ORDER[a.review.review] - CLEANUP_ORDER[b.review.review]);
  return [...attention, ...cleanups];
};

/**
 * Today: Pochi's line and the plan. Before Pochi has done anything the first clean-up (undoable, one minute) is
 * the one "Start here" and the rest wait; later the whole ranking is the list. With nothing to do, the line says so.
 * Whenever mail is still being sorted the line says she is still sorting: no verdict or count is final until then.
 * Her number is the lead row's count, or the emails sorted so far, never a count of rows.
 */
export const todayPlan = (
  data: OverviewData,
  context: {
    readonly returning: boolean;
    readonly scanning: boolean;
    /** Emails the classifier has typed, the count every figure of the screen uses. */
    readonly classified: number;
  },
): Today => {
  const all = planItems(data);
  const unsorted = Math.max(0, data.scanned - context.classified);
  const sorting: PochiLine = { kind: "sorting", emails: unsorted };
  if (all.length === 0) {
    const line: PochiLine =
      unsorted > 0 ? sorting : { kind: context.scanning ? "checking" : "quiet" };
    return { line, start: undefined, items: [] };
  }
  if (!context.returning) {
    const start = all.find((item) => item.kind === "cleanup") ?? all[0];
    return {
      line: unsorted > 0 ? sorting : { kind: "first", emails: context.classified },
      start,
      items: all.filter((item) => item !== start),
    };
  }
  if (unsorted > 0) return { line: sorting, start: undefined, items: all };
  const lead = all.find((item): item is AttentionItem => item.kind === "attention");
  return {
    line:
      lead === undefined
        ? { kind: "cleanup", emails: data.cleanable.reduce((sum, item) => sum + item.count, 0) }
        : { kind: "attention", lead },
    start: undefined,
    items: all,
  };
};

export type PochiMood = "idle" | "thinking" | "sleepy";

/** Pochi sleeps on a quiet day and reads while a scan runs. */
export const pochiState = (line: PochiLine): PochiMood => {
  if (line.kind === "quiet") return "sleepy";
  if (line.kind === "checking" || line.kind === "sorting") return "thinking";
  return "idle";
};
