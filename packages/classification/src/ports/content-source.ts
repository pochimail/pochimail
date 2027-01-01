import type { AsyncResult, CancelSignal } from "@pochimail/kernel/common";
import type { DomainError } from "@pochimail/kernel/errors";
import type { MessageId } from "@pochimail/kernel/ids";
import type { ClassifiableMessage } from "../model/message-facts.ts";

/** Reads mail again from where it lives, into memory only; what cannot be read is left out. */
export interface ContentSource {
  fetch(
    ids: readonly MessageId[],
    signal: CancelSignal,
  ): AsyncResult<readonly ClassifiableMessage[], DomainError>;
}
