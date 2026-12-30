export const CLEANUP_TYPES = ["notification", "newsletter", "promotion"] as const;
export type CleanupType = (typeof CLEANUP_TYPES)[number];

export const isCleanupType = (type: string): type is CleanupType =>
  CLEANUP_TYPES.some((each) => each === type);

/** What the move panel shows: one kind's section, or the list of moves. */
export const MOVE_TARGETS = [...CLEANUP_TYPES, "all"] as const;
export type MoveTarget = (typeof MOVE_TARGETS)[number];

export type Decision = "archive" | "unsubscribe" | "trash" | "keep";

export const SECTION_DECISION: Readonly<Record<CleanupType, Exclude<Decision, "keep">>> = {
  notification: "archive",
  newsletter: "unsubscribe",
  promotion: "trash",
};
