import type { OutputOf } from "#shared/ipc/contract.ts";
import type { ReviewFilter } from "../../lib/review-filter.ts";

type ReviewItem = OutputOf<"review.senders">["items"][number];

/** Whether a row is what the recommendation described: Pochi never offers a protected or kept sender for cleanup. */
export const matchesReview = (filter: ReviewFilter | undefined, item: ReviewItem): boolean => {
  switch (filter) {
    case undefined:
      return true;
    case "unsubscribe":
      return item.canUnsubscribe && !item.kept && !item.hasProtected;
    case "delete":
    case "archive":
      return !item.hasProtected;
    case "waiting":
    case "deadlines":
    case "important":
      return item.hasProtected;
  }
};

/** A cleanup recommendation opens with its rows picked; mail that needs the person is shown, never picked (ADR 0012). */
export const picksMatches = (filter: ReviewFilter | undefined): boolean =>
  filter === "delete" || filter === "archive" || filter === "unsubscribe";
