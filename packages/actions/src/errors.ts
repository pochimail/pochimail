import { DomainError } from "@pochimail/kernel/errors";

export const POLICY_DENIAL_REASONS = [
  "unknown-action-kind",
  "needs-confirmation",
  "protected-category",
  "unsure-category",
  "unknown-category",
  "below-confidence-threshold",
  "not-autopilot-eligible",
  "no-accepted-rule",
  "protected-mail",
  "over-rule-limit",
  "received-before-rule",
  "too-recent",
] as const;
export type PolicyDenialReason = (typeof POLICY_DENIAL_REASONS)[number];

export class PolicyDenied extends DomainError {
  readonly reason: PolicyDenialReason;

  constructor(reason: PolicyDenialReason) {
    super("policy.denied", `Action denied by policy: ${reason}`);
    this.reason = reason;
  }
}
