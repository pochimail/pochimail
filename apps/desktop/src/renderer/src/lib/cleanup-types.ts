import { CLEANUP_TYPES, type CleanupType } from "#shared/cleanup-moves.ts";

export const isCleanupType = (type: string): type is CleanupType =>
  CLEANUP_TYPES.some((each) => each === type);

/** What the move panel shows: one kind's section, or the list of moves. */
export const MOVE_TARGETS = [...CLEANUP_TYPES, "all"] as const;
export type MoveTarget = (typeof MOVE_TARGETS)[number];
