import { CLEANING_FILTER, type CleanableLabel } from "@pochimail/cleanup/policies/labels";
import type { ReviewFilter } from "@pochimail/cleanup/policies/review-filters";
import type { OverviewData } from "./overview-state.ts";

/**
 * One row of Pochi's plan: mail that needs the person, which opens the Waiting on you sheet with its filter, or a
 * clean-up Pochi recommends, which opens its section.
 */
export type PlanItem =
  | {
      readonly kind: "attention";
      readonly id: "waiting";
      readonly count: number;
      /** Age in days of the oldest email still waiting for a reply; 0 when unknown. */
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
      /** Bytes the counted emails take; 0 when the provider reported none. */
      readonly size: number;
    };

type AttentionItem = Extract<PlanItem, { kind: "attention" }>;
/** What a sheet of people waiting lists: one attention filter. */
export type AttentionFilter = AttentionItem["id"];

/** Pochi's one sentence: what it is about, and the number she speaks. */
export type PochiLine =
  | { readonly kind: "first"; readonly emails: number }
  /** The row she leads with: her sentence is that row's, and the row leaves the plan. */
  | { readonly kind: "lead"; readonly item: PlanItem }
  /** Mail is stored that the classifier has not typed yet: no verdict, quiet or otherwise, is true until it has. */
  | { readonly kind: "sorting"; readonly emails: number }
  /** A scan is running and mail is still arriving: how many it has read, and how many rows the plan holds so far. */
  | { readonly kind: "reading"; readonly read: number; readonly found: number }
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
const CLEANUP_ORDER: readonly ReviewFilter[] = ["delete", "archive", "unsubscribe"];
const orderOf = (id: CleanableLabel): number => CLEANUP_ORDER.indexOf(CLEANING_FILTER[id]);

/** Mail that needs the person first, then the clean-ups Pochi recommends. The one ranking of the screen. */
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

/**
 * Pochi's line and the plan. Before Pochi has done anything she points to the first clean-up (undoable, one minute);
 * later to the first row that needs the person, else the first clean-up. That row is her one action and leaves the
 * plan. While a scan brings mail in (or on the first read) she counts what it has read and the rows found so far;
 * while mail is still being sorted she says so. Either way she points to nothing: no verdict is final until then.
 * With nothing to do, the line says so.
 */
export const todayPlan = (
  data: OverviewData,
  context: {
    readonly returning: boolean;
    readonly scanning: boolean;
    /** Emails the running scan has read: the sidebar's progress count. */
    readonly read: number;
    /** Emails with no type yet: the sidebar's count. */
    readonly unsorted: number;
    /** Emails in the mailbox by type: the sum of the sidebar's counts. */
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

/** `celebrate` is one hop, when a check brought something new. */
export type PochiMood = "idle" | "thinking" | "sleepy" | "celebrate";

/** Pochi sleeps on a quiet day and reads while a scan runs. */
export const pochiState = (line: PochiLine): PochiMood => {
  if (line.kind === "quiet") return "sleepy";
  if (line.kind === "checking" || line.kind === "sorting" || line.kind === "reading")
    return "thinking";
  return "idle";
};
