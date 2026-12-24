import type { SuspiciousFlag } from "../model/suspicious-flag.ts";

export interface TrustInput {
  readonly flag: SuspiciousFlag | undefined;
  readonly senderVip: boolean;
  readonly senderRepliedCount: number;
}

const SUSPICIOUS_CONFIDENCE = 0.8;

export const SUSPICIOUS_REASONS = {
  punycode: "punycode-domain",
  lookalike: "lookalike-domain",
} as const;

const LOOKALIKE_LABEL = /[a-z]{2,}[01][a-z]+/;
const INTERNATIONAL_LABEL = /^xn--|\P{ASCII}/u;

export function suspiciousDomainFlag(address: string): SuspiciousFlag | undefined {
  const domain = address.split("@")[1]?.toLowerCase();
  if (domain === undefined || domain === "") return undefined;
  const labels = domain.split(".");
  const reasons: string[] = [];
  if (labels.some((l) => INTERNATIONAL_LABEL.test(l))) reasons.push(SUSPICIOUS_REASONS.punycode);
  if (labels.some((l) => l.split("-").some((part) => LOOKALIKE_LABEL.test(part))))
    reasons.push(SUSPICIOUS_REASONS.lookalike);
  return reasons.length === 0 ? undefined : { reasons, confidence: SUSPICIOUS_CONFIDENCE };
}

export function suspiciousRules(i: TrustInput): SuspiciousFlag | undefined {
  return i.senderVip || i.senderRepliedCount > 0 ? undefined : i.flag;
}
