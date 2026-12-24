export const CLEANABLE_LABELS = ["newsletter", "promotion", "notification"] as const;

export type CleanableLabel = (typeof CLEANABLE_LABELS)[number];
