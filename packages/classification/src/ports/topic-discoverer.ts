import type { AsyncResult, CancelSignal } from "@pochimail/kernel/common";
import type { MessageId } from "@pochimail/kernel/ids";
import type { ClassifiableMessage } from "../model/message-facts.ts";
import type { Topic } from "../model/topic.ts";
import type { AiError } from "./classifier.ts";

export interface TopicProposal {
  readonly name: string;
  readonly messageIds: readonly MessageId[];
}

export interface TopicDiscoverer {
  discover(
    messages: readonly ClassifiableMessage[],
    known: readonly Topic[],
    signal: CancelSignal,
  ): AsyncResult<readonly TopicProposal[], AiError>;
}
