import { DomainError } from "@pochimail/kernel/errors";

export const POLICY_DENIAL_REASONS = [
  "unknown-action-kind",
  "read-only",
  "needs-confirmation",
  "protected-category",
  "unsure-category",
  "unknown-category",
  "below-confidence-threshold",
  "not-autopilot-eligible",
] as const;
export type PolicyDenialReason = (typeof POLICY_DENIAL_REASONS)[number];

export class PolicyDenied extends DomainError {
  readonly reason: PolicyDenialReason;

  constructor(reason: PolicyDenialReason) {
    super("policy.denied", `Action denied by policy: ${reason}`);
    this.reason = reason;
  }
}
