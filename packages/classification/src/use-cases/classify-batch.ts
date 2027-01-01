import type { Clock } from "@pochimail/kernel/clock";
import type { AsyncResult, CancelSignal } from "@pochimail/kernel/common";
import type { Cancelled, DomainError, NotFound, StorageError } from "@pochimail/kernel/errors";
import type { MessageId, WorkspaceId } from "@pochimail/kernel/ids";
import { ok } from "@pochimail/kernel/result";
import type { MessageClassified } from "../events.ts";
import { DERIVED_SNIPPET_MAX_CHARS, type DerivedMessage } from "../model/derived.ts";
import { emailTypeSchema } from "../model/email-type.ts";
import type { ClassifiableMessage } from "../model/message-facts.ts";
import { confidenceSchema } from "../model/scores.ts";
import type { AiError, Classification, Classifier } from "../ports/classifier.ts";
import type { ContentSource } from "../ports/content-source.ts";
import type { ClassificationUnitOfWork } from "../ports/unit-of-work.ts";

interface ClassifyBatchDeps {
  readonly uow: ClassificationUnitOfWork;
  readonly classifier: Classifier;
  readonly clock: Clock;
  /** Asked for mail whose sender and subject are no longer held; without it that mail waits. */
  readonly content?: ContentSource;
}

interface ClassifyBatchRequest {
  readonly workspaceId: WorkspaceId;
  readonly messageIds: readonly MessageId[];
}

interface ClassifyBatchReport {
  readonly classified: number;
  readonly unclassified: readonly MessageId[];
}

type ClassifyBatchError = AiError | DomainError | StorageError | NotFound | Cancelled;

export class ClassifyBatch {
  constructor(private readonly deps: ClassifyBatchDeps) {}

  async execute(
    request: ClassifyBatchRequest,
    signal: CancelSignal,
  ): AsyncResult<ClassifyBatchReport, ClassifyBatchError> {
    const { uow, classifier, clock } = this.deps;
    const read = await this.read(request, signal);
    if (!read.ok) return read;
    const messages = read.value;
    if (messages.length === 0) return ok({ classified: 0, unclassified: request.messageIds });

    const answered = await classifier.classify(messages, signal);
    if (!answered.ok) return answered;

    const byId = new Map(messages.map((m) => [m.id, m]));
    const usable = new Map<
      MessageId,
      Classification & { accountId: ClassifiableMessage["accountId"] }
    >();
    for (const c of answered.value) {
      const message = byId.get(c.messageId);
      const category = emailTypeSchema.safeParse(c.category);
      if (!message || !category.success || !confidenceSchema.safeParse(c.confidence).success) {
        continue;
      }
      usable.set(c.messageId, { ...c, accountId: message.accountId });
    }

    const at = clock.now().toISOString();
    const committed = await uow.run(async (tx) => {
      for (const c of usable.values()) {
        const set = await tx.repositories.messages.setCategory(
          request.workspaceId,
          c.messageId,
          c.category,
        );
        if (!set.ok) return set;
        const message = byId.get(c.messageId);
        const derived: DerivedMessage = {
          schemaVersion: 1,
          workspaceId: request.workspaceId,
          accountId: c.accountId,
          messageId: c.messageId,
          category: c.category,
          reason: c.reasons.filter((r) => r.length > 0).join("; ") || "No reason given",
          confidence: c.confidence,
          modelVersion: c.modelVersion ?? "unknown",
          ...(c.templateHash ? { templateHash: c.templateHash } : {}),
          ...(c.embeddingRef ? { embeddingRef: c.embeddingRef } : {}),
          snippet: (message?.snippet ?? "").slice(0, DERIVED_SNIPPET_MAX_CHARS),
          derivedAt: at,
        };
        const saved = await tx.repositories.derived.save(derived);
        if (!saved.ok) return saved;
        const event = {
          id: `classified:${c.messageId}:${c.category}`,
          type: "MessageClassified",
          version: 1,
          workspaceId: request.workspaceId,
          occurredAt: at,
          payload: {
            accountId: c.accountId,
            messageId: c.messageId,
            category: c.category,
            confidence: c.confidence,
          },
        } satisfies MessageClassified;
        const appended = await tx.events.append([event]);
        if (!appended.ok) return appended;
      }
      return ok(undefined);
    }, signal);
    if (!committed.ok) return committed;

    return ok({
      classified: usable.size,
      unclassified: request.messageIds.filter((id) => !usable.has(id)),
    });
  }

  private async read(
    { workspaceId, messageIds }: ClassifyBatchRequest,
    signal: CancelSignal,
  ): AsyncResult<readonly ClassifiableMessage[], ClassifyBatchError> {
    const { uow, content, clock } = this.deps;
    const held = await uow.reads.messages.readContent(workspaceId, messageIds);
    if (!held.ok) return held;
    const byId = new Map(held.value.map((m) => [m.id, m]));
    const missing = messageIds.filter((id) => !byId.has(id));
    if (content !== undefined && missing.length > 0) {
      const again = await content.fetch(missing, signal);
      if (!again.ok) return again;
      for (const m of again.value) if (missing.includes(m.id)) byId.set(m.id, m);
      const lost = missing.filter((id) => !byId.has(id));
      if (lost.length > 0) {
        const marked = await uow.run(
          (tx) =>
            tx.repositories.messages.markUnreadable(workspaceId, lost, clock.now().toISOString()),
          signal,
        );
        if (!marked.ok) return marked;
      }
    }
    return ok(messageIds.flatMap((id) => byId.get(id) ?? []));
  }
}
