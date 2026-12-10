export const REVIEW_FILTERS = [
  "waiting",
  "deadlines",
  "important",
  "delete",
  "archive",
  "unsubscribe",
] as const;
export type ReviewFilter = (typeof REVIEW_FILTERS)[number];

export const ATTENTION_SIGNALS_BY_FILTER = {
  waiting: "needs-reply",
  deadlines: "time-sensitive",
  important: "important-sender",
} as const;
