import type { AutonomyLevel } from "@pochimail/actions/policies/autonomy";
import type { ScopeTier } from "@pochimail/net/oauth/providers";

export const scopeTierFor = (autonomy: AutonomyLevel): ScopeTier =>
  autonomy === "just-look" ? "read" : "modify";
