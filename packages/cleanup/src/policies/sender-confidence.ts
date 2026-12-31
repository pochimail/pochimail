export const SENDER_CONFIDENCES = ["sure", "call", "kept", "protected"] as const;
export type SenderConfidence = (typeof SENDER_CONFIDENCES)[number];

export interface ConfidenceFacts {
  readonly protecting: boolean;
  readonly kept: boolean;
  readonly unsure: number;
  readonly opened: number;
}

export const confidenceOf = (facts: ConfidenceFacts): SenderConfidence => {
  if (facts.protecting) return "protected";
  if (facts.kept) return "kept";
  return facts.unsure === 0 && facts.opened === 0 ? "sure" : "call";
};

/** A company's emails that Clean up counts as never opened: none unless every sender of it is sure. */
export const neverOpened = (
  senders: readonly { readonly confidence: SenderConfidence; readonly count: number }[],
): number =>
  senders.every((sender) => sender.confidence === "sure")
    ? senders.reduce((total, sender) => total + sender.count, 0)
    : 0;
