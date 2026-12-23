import { ATTENTION_SIGNALS_BY_FILTER, type ReviewFilter } from "./review-filters.ts";

export const CLEANABLE_LABELS = ["newsletter", "promotion", "notification"] as const;
export type CleanableLabel = (typeof CLEANABLE_LABELS)[number];

export const ATTENTION_SIGNALS: readonly string[] = [
  ...Object.values(ATTENTION_SIGNALS_BY_FILTER),
  "has-document",
];

export const CLEANING_FILTER: Readonly<Record<CleanableLabel, ReviewFilter>> = {
  newsletter: "unsubscribe",
  promotion: "delete",
  notification: "archive",
};

export const PROTECTING_SIGNALS: readonly string[] = [...ATTENTION_SIGNALS, "waiting-on-them"];
