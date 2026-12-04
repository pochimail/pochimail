/** What a recommendation asks the type screen to show: the router's `review` param. */
const REVIEW_FILTERS = [
  "waiting",
  "deadlines",
  "important",
  "delete",
  "archive",
  "unsubscribe",
] as const;
export type ReviewFilter = (typeof REVIEW_FILTERS)[number];

export const isReviewFilter = (value: string): value is ReviewFilter =>
  REVIEW_FILTERS.some((filter) => filter === value);
