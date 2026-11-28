import { Cancelled } from "@pochimail/kernel/errors";
import { err, ok } from "@pochimail/kernel/result";
import type { ClassifiableMessage } from "../model/message-facts.ts";
import type { Classification, Classifier } from "../ports/classifier.ts";
import { decide, type RuleDecision } from "./rule-engine.ts";
import { type SenderHint, senderHint } from "./sender-hints.ts";

export const RULES_VERSION = "rules-1";
/** The reason of a message no layer decided: it was filed under the fallback type and is worth another look once a model is ready. */
export const RULES_UNSURE_REASON = "rules.unsure";

/** Sender classes whose address alone decides; for the others the headers do, so mixed headers mean unsure. */
const SENDER_DECIDES: ReadonlySet<SenderHint> = new Set([
  "transactional",
  "promotion",
  "newsletter",
  "notification",
]);

const bySender = (messages: readonly ClassifiableMessage[]): ClassifiableMessage[][] => {
  const groups = new Map<string, ClassifiableMessage[]>();
  for (const m of messages) groups.set(m.from, [...(groups.get(m.from) ?? []), m]);
  return [...groups.values()];
};

/** One decision for the whole sender, or `undefined` when it is mixed or the rules are unsure. */
const decideSender = (
  members: readonly ClassifiableMessage[],
  decider: typeof decide,
): RuleDecision | undefined => {
  const [first] = members;
  if (first === undefined) return undefined;
  const sender = senderHint(first.from);
  const mixed = members.some((m) => m.hasListUnsubscribe !== first.hasListUnsubscribe);
  if (mixed && !SENDER_DECIDES.has(sender)) return undefined;
  return decider({ hasListUnsubscribe: first.hasListUnsubscribe, sender });
};

/**
 * Layer 1 as a `Classifier`: no model. Decides once per sender in the batch and applies it to the members; a sender
 * whose messages differ in bulk headers is mixed and stays unsure. Unsure messages get no answer, so the next layer
 * (or the default type) takes them.
 */
export const createRulesClassifier = (decider: typeof decide = decide): Classifier => ({
  async classify(messages, signal) {
    if (signal.aborted) return err(new Cancelled());
    const answers: Classification[] = [];
    for (const members of bySender(messages)) {
      const decision = decideSender(members, decider);
      if (decision === undefined) continue;
      for (const m of members) {
        answers.push({
          messageId: m.id,
          category: decision.category,
          confidence: decision.confidence,
          reasons: [decision.reason],
          modelVersion: RULES_VERSION,
        });
      }
    }
    return ok(answers);
  },
});
