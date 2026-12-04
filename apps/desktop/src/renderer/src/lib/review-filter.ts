import { REVIEW_FILTERS, type ReviewFilter } from "@pochimail/cleanup/policies/review-filters";

/** What a recommendation asks the type screen to show: the router's `review` param. The worker applies it. */
export type { ReviewFilter };

export const isReviewFilter = (value: string): value is ReviewFilter =>
  REVIEW_FILTERS.some((filter) => filter === value);

/** A cleanup recommendation opens with its rows picked; mail that needs the person is shown, never picked (ADR 0012). */
export const picksMatches = (filter: ReviewFilter | undefined): boolean =>
  filter === "delete" || filter === "archive" || filter === "unsubscribe";
