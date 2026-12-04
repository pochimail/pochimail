/** What a recommendation asks a review list to show: the Overview's own counts, one per value. */
export const REVIEW_FILTERS = [
  "waiting",
  "deadlines",
  "important",
  "delete",
  "archive",
  "unsubscribe",
] as const;
export type ReviewFilter = (typeof REVIEW_FILTERS)[number];

/** The sure signal each attention count and its filter reads; waiting leaves out mail also from an important sender. */
export const ATTENTION_SIGNALS_BY_FILTER = {
  waiting: "needs-reply",
  deadlines: "time-sensitive",
  important: "important-sender",
} as const;
