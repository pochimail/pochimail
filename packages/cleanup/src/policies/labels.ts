import { ATTENTION_SIGNALS_BY_FILTER } from "./review-filters.ts";

export const CLEANABLE_LABELS = ["newsletter", "promotion", "notification"] as const;

export const ATTENTION_SIGNALS: readonly string[] = [
  ...Object.values(ATTENTION_SIGNALS_BY_FILTER),
  "has-document",
];

export const PROTECTING_SIGNALS: readonly string[] = [...ATTENTION_SIGNALS, "waiting-on-them"];
