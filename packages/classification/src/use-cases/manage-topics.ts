import type { AsyncResult } from "@pochimail/kernel/common";
import { InvalidStateError, type NotFound, type StorageError } from "@pochimail/kernel/errors";
import type { TopicId, WorkspaceId } from "@pochimail/kernel/ids";
import { err, ok } from "@pochimail/kernel/result";
import { type Topic, topicSchema } from "../model/topic.ts";
import type { ClassificationUnitOfWork } from "../ports/unit-of-work.ts";

type Failure = StorageError | NotFound | InvalidStateError;

const keyOf = (name: string) => name.normalize("NFKC").trim().replace(/\s+/g, " ").toLowerCase();

/** What the person does to the topics the model found: rename, merge, hide and show. Only the topic rows change; no email is touched. */
export class ManageTopics {
  constructor(private readonly deps: { readonly uow: ClassificationUnitOfWork }) {}

  /** A name another shown topic already has is refused: two topics must never look the same. */
  async rename(ws: WorkspaceId, id: TopicId, rawName: string): AsyncResult<Topic, Failure> {
    const name = topicSchema.shape.name.safeParse(rawName.trim().replace(/\s+/g, " "));
    if (!name.success) return err(new InvalidStateError("Topic name is not valid"));
    return this.change(
      ws,
      async (topics) => {
        const topic = topics.find((t) => t.id === id);
        if (topic === undefined) return undefined;
        if (
          topics.some(
            (t) => t.id !== id && t.mergedInto === undefined && keyOf(t.name) === keyOf(name.data),
          )
        )
          return new InvalidStateError("A topic with that name exists");
        return [{ ...topic, name: name.data }];
      },
      id,
    );
  }

  async setHidden(ws: WorkspaceId, id: TopicId, hidden: boolean): AsyncResult<Topic, Failure> {
    return this.change(
      ws,
      async (topics) => {
        const topic = topics.find((t) => t.id === id);
        return topic === undefined ? undefined : [{ ...topic, hidden }];
      },
      id,
    );
  }

  /** `source` joins `target`: its emails count there and its name leads there, so a later scan never recreates it. */
  async merge(ws: WorkspaceId, source: TopicId, target: TopicId): AsyncResult<Topic, Failure> {
    if (source === target) return err(new InvalidStateError("A topic cannot merge into itself"));
    return this.change(
      ws,
      async (topics) => {
        const from = topics.find((t) => t.id === source);
        const into = topics.find((t) => t.id === target);
        if (from === undefined || into === undefined) return undefined;
        if (into.mergedInto !== undefined)
          return new InvalidStateError("The target was merged away");
        // Topics already merged into `source` follow it.
        return [
          { ...from, mergedInto: target },
          ...topics
            .filter((t) => t.mergedInto === source)
            .map((t) => ({ ...t, mergedInto: target })),
        ];
      },
      target,
    );
  }

  private async change(
    ws: WorkspaceId,
    edit: (topics: readonly Topic[]) => Promise<Topic[] | InvalidStateError | undefined>,
    answer: TopicId,
  ): AsyncResult<Topic, Failure> {
    const { uow } = this.deps;
    const known = await uow.reads.topics.list(ws);
    if (!known.ok) return known;
    const edited = await edit(known.value);
    if (edited === undefined) return err(new InvalidStateError("Topic does not exist"));
    if (edited instanceof InvalidStateError) return err(edited);
    const saved = await uow.run(async (tx) => {
      for (const topic of edited) {
        const done = await tx.repositories.topics.save(topic);
        if (!done.ok) return done;
      }
      return ok(undefined);
    });
    if (!saved.ok) return saved;
    const after = await uow.reads.topics.get(ws, answer);
    return after;
  }
}
