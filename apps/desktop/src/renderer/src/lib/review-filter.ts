import { REVIEW_FILTERS, type ReviewFilter } from "@pochimail/cleanup/policies/review-filters";

/** What a recommendation asks the type screen to show: the router's `review` param. The worker applies it. */
export type { ReviewFilter };

export const isReviewFilter = (value: string): value is ReviewFilter =>
  REVIEW_FILTERS.some((filter) => filter === value);
