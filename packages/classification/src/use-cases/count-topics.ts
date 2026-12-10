import type { AsyncResult } from "@pochimail/kernel/common";
import type { StorageError } from "@pochimail/kernel/errors";
import type { AccountId, WorkspaceId } from "@pochimail/kernel/ids";
import { ok } from "@pochimail/kernel/result";
import type { Topic } from "../model/topic.ts";
import type { ClassificationUnitOfWork } from "../ports/unit-of-work.ts";

export interface TopicCount {
  readonly id: Topic["id"];
  readonly name: string;
  readonly count: number;
}

export class CountTopics {
  constructor(private readonly deps: { readonly uow: ClassificationUnitOfWork }) {}

  async execute(
    workspaceId: WorkspaceId,
    accountIds: readonly AccountId[],
  ): AsyncResult<readonly TopicCount[], StorageError> {
    const { messages, topics } = this.deps.uow.reads;
    const counted = await messages.countByTopic(workspaceId, accountIds);
    if (!counted.ok) return counted;
    const known = await topics.list(workspaceId);
    if (!known.ok) return known;
    const total = new Map<Topic["id"], number>();
    for (const t of known.value)
      total.set(
        t.mergedInto ?? t.id,
        (total.get(t.mergedInto ?? t.id) ?? 0) + (counted.value[t.id] ?? 0),
      );
    return ok(
      known.value
        .filter((t) => t.mergedInto === undefined && !t.hidden)
        .map((t) => ({ id: t.id, name: t.name, count: total.get(t.id) ?? 0 }))
        .sort((a, b) => (a.name < b.name ? -1 : 1)),
    );
  }
}
