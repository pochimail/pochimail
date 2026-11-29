import type { Clock } from "@pochimail/kernel/clock";
import type { AsyncResult } from "@pochimail/kernel/common";
import { InvalidStateError, type NotFound, type StorageError } from "@pochimail/kernel/errors";
import type { MessageId, WorkspaceId } from "@pochimail/kernel/ids";
import { err } from "@pochimail/kernel/result";
import type { EmailType } from "../model/email-type.ts";
import type { LearnedRuleRepository } from "../ports/learned-rule-repository.ts";
import type { SenderHashSource } from "../ports/sender-hash-source.ts";

export interface RecordCorrectionDeps {
  readonly rules: LearnedRuleRepository;
  readonly senders: SenderHashSource;
  readonly clock: Clock;
}

/**
 * The person said mail like this message is of `type`. The rule is keyed by the message's sender hash and replaces any
 * earlier one for that sender, so the sender's next mail is decided by it (reason `learned`). A sender that is not
 * known has no hash to key on, so nothing is learned. A rule decides the type only: protection reads signals
 * (ADR 0012), which a type never overrides.
 */
export class RecordCorrection {
  constructor(private readonly deps: RecordCorrectionDeps) {}

  async execute(
    workspaceId: WorkspaceId,
    messageId: MessageId,
    type: EmailType,
  ): AsyncResult<void, StorageError | NotFound | InvalidStateError> {
    const sender = await this.deps.senders.senderOf(workspaceId, messageId);
    if (!sender.ok) return sender;
    if (sender.value.senderHash === "") return err(new InvalidStateError("The sender is unknown"));
    return this.deps.rules.save({
      schemaVersion: 1,
      workspaceId,
      accountId: sender.value.accountId,
      senderHash: sender.value.senderHash,
      type,
      source: "correction",
      createdAt: this.deps.clock.now().toISOString(),
    });
  }
}
