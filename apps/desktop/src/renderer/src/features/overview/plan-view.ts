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

type AttentionItem = Extract<PlanItem, { kind: "attention" }>;

/** Pochi's one sentence: what it is about, and the number she speaks. */
export type PochiLine =
  | { readonly kind: "first"; readonly emails: number }
  /** The row she leads with: her sentence is that row's, and the row leaves the plan. */
  | { readonly kind: "lead"; readonly item: PlanItem }
  /** Mail is stored that the classifier has not typed yet: no verdict, quiet or otherwise, is true until it has. */
  | { readonly kind: "sorting"; readonly emails: number }
  | { readonly kind: "checking" }
  | { readonly kind: "quiet" };

export type Today = {
  readonly line: PochiLine;
  /** The one action under Pochi's line: the row she points to. Absent while sorting, reading, or on a quiet day. */
  readonly lead: PlanItem | undefined;
  /** The plan: every other row, so none repeats the line. */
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
 * Pochi's line and the plan. Before Pochi has done anything she points to the first clean-up (undoable, one minute);
 * later to the first row that needs the person, else the first clean-up. That row is her one action and leaves the
 * plan. While mail is still being sorted she says so and points to nothing: no verdict is final until then. With
 * nothing to do, the line says so.
 */
export const todayPlan = (
  data: OverviewData,
  context: {
    readonly returning: boolean;
    readonly scanning: boolean;
    /** Emails with no type yet: the sidebar's count. */
    readonly unsorted: number;
    /** Emails in the mailbox by type: the sum of the sidebar's counts. */
    readonly sorted: number;
  },
): Today => {
  const all = planItems(data);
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

/** `celebrate` is one hop, when a check brought something new. */
export type PochiMood = "idle" | "thinking" | "sleepy" | "celebrate";

/** Pochi sleeps on a quiet day and reads while a scan runs. */
export const pochiState = (line: PochiLine): PochiMood => {
  if (line.kind === "quiet") return "sleepy";
  if (line.kind === "checking" || line.kind === "sorting") return "thinking";
  return "idle";
};
