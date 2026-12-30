import type { TopicId } from "@pochimail/kernel/ids";
import type { DerivedMessage } from "../model/derived.ts";
import type { ClassifiableMessage, SignalFacts } from "../model/message-facts.ts";
import type { SuspiciousFlag } from "../model/suspicious-flag.ts";
import { OWNER_ADDRESS } from "./samples.ts";

export type StoredMessage = ClassifiableMessage & {
  category: string;
  topicIds?: readonly TopicId[];
  attachmentCount?: number;
  flagged?: boolean;
  suspicious?: SuspiciousFlag;
};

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
    flagged: m.flagged ?? false,
    ...(m.attachmentCount === undefined ? {} : { attachmentCount: m.attachmentCount }),
  };
}
