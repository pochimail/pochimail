import type { TopicId } from "@pochimail/kernel/ids";
import type { DerivedMessage } from "../model/derived.ts";
import type { ClassifiableMessage, SignalFacts } from "../model/message-facts.ts";
import type { SuspiciousFlag } from "../model/suspicious-flag.ts";
import { OWNER_ADDRESS } from "./samples.ts";

/** A message as the in-memory mailbox keeps it, with the facts only signals read. */
export type StoredMessage = ClassifiableMessage & {
  category: string;
  topicIds?: readonly TopicId[];
  attachmentCount?: number;
  suspicious?: SuspiciousFlag;
};

/** The facts the signal rules read of one stored message and its sender's statistics. */
export function factsOf(
  m: StoredMessage,
  sender: { vip: boolean; repliedCount: number } | undefined,
  decision: DerivedMessage | undefined,
): SignalFacts {
  return {
    messageId: m.id,
    fromOwner: m.from === "" ? undefined : m.from.toLowerCase() === OWNER_ADDRESS,
    ...(m.suspicious === undefined ? {} : { suspicious: m.suspicious }),
    ...(decision === undefined
      ? {}
      : { decision: { category: decision.category, confidence: decision.confidence } }),
    storedCategory: m.category,
    receivedAt: m.receivedAt,
    opened: m.opened,
    lastInThread: true,
    senderVip: sender?.vip ?? false,
    senderRepliedCount: sender?.repliedCount ?? 0,
    hasListUnsubscribe: m.hasListUnsubscribe,
    ...(m.attachmentCount === undefined ? {} : { attachmentCount: m.attachmentCount }),
  };
}
