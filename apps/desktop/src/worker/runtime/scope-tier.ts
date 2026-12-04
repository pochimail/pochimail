import type { AutonomyLevel } from "@pochimail/actions/policies/autonomy";
import type { ScopeTier } from "@pochimail/net/oauth/providers";

/** Just look reads; Suggest and Autopilot need the modify tier (ADR 0007 scope table). */
export const scopeTierFor = (autonomy: AutonomyLevel): ScopeTier =>
  autonomy === "just-look" ? "read" : "modify";
