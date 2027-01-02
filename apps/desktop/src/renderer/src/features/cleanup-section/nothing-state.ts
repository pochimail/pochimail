import { holdsMoves, type Reading } from "#renderer/lib/moves.ts";
import type { SectionTotals } from "./section-plan.ts";

const emailsOf = (totals: SectionTotals): number =>
  (["sure", "call", "kept", "protected"] as const).reduce(
    (all, confidence) => all + totals[confidence].emails,
    0,
  );

/** Why a move has no list, or undefined when it has one to show. */
export const nothingState = (
  read: { readonly reading: Reading | null; readonly status: string },
  totals: { readonly isError: boolean; readonly data: SectionTotals | undefined },
  outcome: object | null,
): "loading" | "failed" | "empty" | undefined => {
  if (holdsMoves(read.reading) || read.status === "pending") return "loading";
  if (totals.isError || read.status === "failed") return "failed";
  if (totals.data === undefined) return "loading";
  // A run that emptied the move still says what it did.
  return outcome === null && emailsOf(totals.data) === 0 ? "empty" : undefined;
};
