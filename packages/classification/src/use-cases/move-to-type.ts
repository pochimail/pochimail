import type { Clock } from "@pochimail/kernel/clock";
import type { AsyncResult, CancelSignal } from "@pochimail/kernel/common";
import type { Cancelled, NotFound, StorageError } from "@pochimail/kernel/errors";
import type { MessageId, WorkspaceId } from "@pochimail/kernel/ids";
import { err, ok } from "@pochimail/kernel/result";
import { DERIVED_SNIPPET_MAX_CHARS, type DerivedMessage } from "../model/derived.ts";
import type { EmailType } from "../model/email-type.ts";
import type { ClassificationUnitOfWork } from "../ports/unit-of-work.ts";
import { LEARNED_VERSION } from "../rules/learned-layer.ts";
import type { RecordCorrection } from "./record-correction.ts";

interface MoveToTypeDeps {
  readonly uow: ClassificationUnitOfWork;
  readonly correction: RecordCorrection;
  readonly clock: Clock;
}

interface MoveToTypeResult {
  readonly previous: EmailType | undefined;
  readonly correctionError?: string;
}

export class MoveToType {
  constructor(private readonly deps: MoveToTypeDeps) {}

  async execute(
    workspaceId: WorkspaceId,
    messageId: MessageId,
    type: EmailType,
    signal: CancelSignal,
  ): AsyncResult<MoveToTypeResult, StorageError | NotFound | Cancelled> {
    const { uow, clock } = this.deps;
    const message = await uow.reads.messages.get(workspaceId, messageId);
    if (!message.ok) return message;
    const before = await uow.reads.derived.get(workspaceId, messageId);
    if (!before.ok && before.error.code !== "storage.not_found") return before;
    const derived: DerivedMessage = {
      schemaVersion: 1,
      workspaceId,
      accountId: message.value.accountId,
      messageId,
      category: type,
      reason: "learned",
      confidence: 1,
      modelVersion: LEARNED_VERSION,
      snippet: message.value.snippet.slice(0, DERIVED_SNIPPET_MAX_CHARS),
      derivedAt: clock.now().toISOString(),
    };
    const moved = await uow.run(async (tx) => {
      const set = await tx.repositories.messages.setCategory(workspaceId, messageId, type);
      if (!set.ok) return set;
      return tx.repositories.derived.save(derived);
    }, signal);
    if (!moved.ok) return moved.error.code === "operation.cancelled" ? err(moved.error) : moved;
    const corrected = await this.deps.correction.execute(workspaceId, messageId, type);
    return ok({
      previous: before.ok ? before.value.category : undefined,
      ...(corrected.ok ? {} : { correctionError: corrected.error.code }),
    });
  }
}
