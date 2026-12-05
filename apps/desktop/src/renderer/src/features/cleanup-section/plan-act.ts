import type { PlanSummary } from "./section-plan.ts";

/**
 * The one act a plan names, with the counts it runs on: the bar's button, the confirmation's title and its button say
 * it alike. Unsubscribed senders' mail is archived (ADR 0013), so it counts in `archive`; Keep moves nothing.
 */
export type PlanAct =
  | {
      readonly kind: "archive" | "unsubscribe" | "trash" | "mixed";
      readonly emails: number;
      readonly senders: number;
    }
  | { readonly kind: "unsubscribeOnly" | "keep"; readonly senders: number };

export function actOf(summary: PlanSummary): PlanAct {
  const { archive, trash, unsubscribe, keep } = summary;
  if (trash.emails > 0 && (archive.emails > 0 || unsubscribe.senders > 0))
    return {
      kind: "mixed",
      emails: archive.emails + trash.emails,
      senders: archive.senders + trash.senders,
    };
  if (trash.emails > 0) return { kind: "trash", emails: trash.emails, senders: trash.senders };
  if (archive.emails > 0)
    return {
      kind: unsubscribe.senders > 0 ? "unsubscribe" : "archive",
      emails: archive.emails,
      senders: archive.senders,
    };
  if (unsubscribe.senders > 0) return { kind: "unsubscribeOnly", senders: unsubscribe.senders };
  return { kind: "keep", senders: keep.senders };
}
