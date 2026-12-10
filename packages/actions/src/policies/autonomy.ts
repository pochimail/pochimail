import type { ActionKind } from "../model/action.ts";

export const AUTONOMY_LEVELS = ["just-look", "suggest", "autopilot"] as const;
export type AutonomyLevel = (typeof AUTONOMY_LEVELS)[number];

export const AUTOPILOT_CONFIDENCE_THRESHOLD = 0.9;

export const AUTOPILOT_ELIGIBLE: Record<ActionKind, boolean> = {
  archive: true,
  unsubscribe: true,
  "apply-label": false,
  unarchive: false,
  trash: false,
  untrash: false,
  "remove-label": false,
  "mark-handled": false,
  "unmark-handled": false,
};

export function isActionKind(kind: string): kind is ActionKind {
  return Object.hasOwn(AUTOPILOT_ELIGIBLE, kind);
}
