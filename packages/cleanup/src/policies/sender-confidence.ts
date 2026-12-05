/** How sure Pochi is about a sender, in the order the rules apply. */
export const SENDER_CONFIDENCES = ["sure", "call", "kept", "protected"] as const;
export type SenderConfidence = (typeof SENDER_CONFIDENCES)[number];

export interface ConfidenceFacts {
  /** Some email of the sender carries a protecting signal, sure or not (ADR 0012). */
  readonly protecting: boolean;
  /** The person marked the sender Keep (ADR 0013). */
  readonly kept: boolean;
  /** Emails whose type Pochi is unsure of. */
  readonly unsure: number;
  /** Emails the person opened. */
  readonly opened: number;
}

/**
 * Protected and kept senders are never pre-picked. Of the rest, Pochi is sure only of a sender it classified without
 * doubt and whose mail the person never opens; every other sender is the person's call.
 */
export const confidenceOf = (facts: ConfidenceFacts): SenderConfidence => {
  if (facts.protecting) return "protected";
  if (facts.kept) return "kept";
  return facts.unsure === 0 && facts.opened === 0 ? "sure" : "call";
};
