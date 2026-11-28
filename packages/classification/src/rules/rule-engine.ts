import type { EmailType } from "../model/email-type.ts";
import type { SenderHint } from "./sender-hints.ts";

/** Plain facts about one message: booleans and enums, never an address or text. */
export interface RuleFacts {
  readonly hasListUnsubscribe: boolean;
  readonly sender: SenderHint;
}

/** A closed set: the explanations (#288) translate each code. */
type RuleReason =
  | "rules.transactional-sender"
  | "rules.promotion-sender"
  | "rules.newsletter-sender"
  | "rules.notification-sender"
  | "rules.automated-sender"
  | "rules.bulk-headers"
  | "rules.person-sender";

export interface RuleDecision {
  readonly category: EmailType;
  readonly confidence: number;
  readonly reason: RuleReason;
}

/**
 * Layer 1: headers and sender class decide the bulk of mail. `undefined` means unsure and the next layer decides.
 * Only a person-looking sender without bulk headers is `personal`; a bulk header never makes a person's mail a
 * newsletter, promotion or notification.
 */
export const decide = ({ hasListUnsubscribe, sender }: RuleFacts): RuleDecision | undefined => {
  switch (sender) {
    case "transactional":
      return { category: "transactional", confidence: 0.85, reason: "rules.transactional-sender" };
    case "promotion":
      return { category: "promotion", confidence: 0.85, reason: "rules.promotion-sender" };
    case "newsletter":
      return { category: "newsletter", confidence: 0.85, reason: "rules.newsletter-sender" };
    case "notification":
      return { category: "notification", confidence: 0.8, reason: "rules.notification-sender" };
    case "automated":
      return hasListUnsubscribe
        ? undefined
        : { category: "notification", confidence: 0.7, reason: "rules.automated-sender" };
    case "person":
      return hasListUnsubscribe
        ? undefined
        : { category: "personal", confidence: 0.7, reason: "rules.person-sender" };
    case "unknown":
      return hasListUnsubscribe
        ? { category: "newsletter", confidence: 0.6, reason: "rules.bulk-headers" }
        : undefined;
  }
};
