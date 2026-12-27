import type { CleanupType } from "#renderer/lib/cleanup-types.ts";
import type { Move } from "#renderer/lib/moves.ts";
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
      readonly id: CleanupType;
      readonly move: Move;
    };

type AttentionItem = Extract<PlanItem, { kind: "attention" }>;
export type AttentionFilter = AttentionItem["id"];

export type PochiLine =
  | { readonly kind: "first"; readonly emails: number }
  | { readonly kind: "lead"; readonly item: PlanItem }
  | { readonly kind: "sorting"; readonly emails: number }
  | { readonly kind: "reading"; readonly read: number; readonly found: number }
  | { readonly kind: "checking" }
  | { readonly kind: "queued" }
  | { readonly kind: "quiet" };

export type Today = {
  readonly line: PochiLine;
  readonly lead: PlanItem | undefined;
  readonly items: readonly PlanItem[];
};

export const planItems = (data: OverviewData, moves: readonly Move[]): PlanItem[] => {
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
  const cleanups = moves.map((move) => ({ kind: "cleanup" as const, id: move.type, move }));
  return [...attention, ...cleanups];
};

export const todayPlan = (
  data: OverviewData,
  moves: readonly Move[],
  context: {
    readonly returning: boolean;
    readonly scanning: boolean;
    readonly queued?: boolean;
    readonly read: number;
    readonly unsorted: number;
  },
): Today => {
  const all = planItems(data, moves);
  if (context.scanning && (context.unsorted > 0 || !context.returning))
    return {
      line: context.queued
        ? { kind: "queued" }
        : { kind: "reading", read: context.read, found: all.length },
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
      : {
          kind: "first",
          emails: moves.reduce((sum, move) => sum + move.emails, 0),
        },
    lead,
    items: all.filter((item) => item !== lead),
  };
};
