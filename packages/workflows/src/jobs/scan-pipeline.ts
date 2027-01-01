import type { Classifier } from "@pochimail/classification/ports/classifier";
import type { ContentSource } from "@pochimail/classification/ports/content-source";
import { ClassifyBatch } from "@pochimail/classification/use-cases/classify-batch";
import { DetectSignals } from "@pochimail/classification/use-cases/detect-signals";
import type { Clock } from "@pochimail/kernel/clock";
import type { CancelSignal } from "@pochimail/kernel/common";
import type { DomainError } from "@pochimail/kernel/errors";
import type { AccountId, MessageId, WorkspaceId } from "@pochimail/kernel/ids";
import { err, ok } from "@pochimail/kernel/result";
import type { IncomingMessage } from "@pochimail/mailbox/model/message";
import { sanitizeIncoming } from "@pochimail/mailbox/policies/sanitize-incoming";
import type { MailReader, SyncCursor } from "@pochimail/mailbox/ports/mail-reader";
import { StoreMessages } from "@pochimail/mailbox/use-cases/store-messages";
import { UpsertThreads } from "@pochimail/mailbox/use-cases/upsert-threads";
import type { JobQueue } from "@pochimail/pipeline/job-queue";
import { createPipeline } from "@pochimail/pipeline/job-runner";
import type { CursorStore, Pipeline, Stage } from "@pochimail/pipeline/pipeline-types";
import type { RetryPolicy } from "@pochimail/pipeline/retry";
import { flagSuspicious } from "../flag-suspicious.ts";
import type { MailProvider } from "../ports/mail-provider.ts";
import type { WorkflowUnitOfWork } from "../ports/unit-of-work.ts";
import { readAccountEvent } from "../read-account-event.ts";
import type { CursorCodec } from "../use-cases/run-incremental-sync.ts";

const SCAN_PIPELINE_NAME = "scan";

export interface ScanPipelineDeps {
  readonly uow: WorkflowUnitOfWork;
  readonly provider: MailProvider;
  readonly classifier: Classifier;
  readonly clock: Clock;
  readonly queue: JobQueue;
  readonly random: () => number;
  readonly workspaceId: WorkspaceId;
  readonly accountId: AccountId;
  readonly maxInFlightBatches?: number;
  readonly classifyConcurrency?: number;
  readonly retryPolicy?: RetryPolicy;
  readonly onBatchProcessed?: (count: number) => Promise<void> | void;
}

interface Fetched {
  readonly messages: readonly IncomingMessage[];
}

export function createScanPipeline(deps: ScanPipelineDeps): Pipeline {
  const { uow, workspaceId, accountId } = deps;
  const store = new StoreMessages({ uow });
  // The page in hand, so that classifying it does not read it from the provider a second time.
  const inHand = new Map<MessageId, IncomingMessage>();
  const stages = createClassifyStages(deps, inHand);
  const cursors: CursorStore = {
    get: (scope) => uow.reads.cursors.get(workspaceId, accountId, scope),
    set: (cursor) => uow.run((tx) => tx.repositories.cursors.set(workspaceId, accountId, cursor)),
  };

  const sync: Stage<Fetched, StoredBatch> = {
    name: "sync",
    concurrency: 1,
    process: async (item) => {
      const messages = item.messages.map(flagSuspicious);
      const ids = await store.execute({ workspaceId, accountId, messages });
      if (!ids.ok) return err(ids.error as DomainError);
      const stored = new Set(ids.value);
      for (const m of messages) if (stored.has(m.id)) inHand.set(m.id, m);
      const threaded = await uow.run((tx) =>
        new UpsertThreads().execute(
          tx,
          messages.filter((m) => stored.has(m.id)),
        ),
      );
      return threaded.ok ? ok({ ids: ids.value }) : err(threaded.error as DomainError);
    },
  };
  return createPipeline<Fetched>({
    name: SCAN_PIPELINE_NAME,
    workspaceId,
    cursors,
    queue: deps.queue,
    clock: deps.clock,
    random: deps.random,
    itemKey: batchKey,
    ...(deps.maxInFlightBatches === undefined
      ? {}
      : { maxInFlightBatches: deps.maxInFlightBatches }),
    ...(deps.retryPolicy ? { retryPolicy: deps.retryPolicy } : {}),
    source: async (cursor, signal) => {
      const fetched = await deps.provider.sync(decode(cursor), signal);
      if (!fetched.ok) return fetched;
      const { messages, nextCursor, hasMore, removed = [] } = fetched.value;
      const gone = await uow.run((tx) =>
        tx.repositories.messages.markTrashed(workspaceId, accountId, removed),
      );
      if (!gone.ok) return gone;
      return ok({
        items: messages.length === 0 ? [] : [{ messages: messages.map(readAccountEvent) }],
        nextCursor: encode(nextCursor),
        hasMore,
      });
    },
  })
    .stage(sync)
    .stage(stages.classify)
    .stage(stages.signals)
    .build();
}

function batchKey(item: Fetched): string {
  const stored = item as Partial<StoredBatch>;
  const ids = stored.ids ?? item.messages.map((m) => m.id);
  return `${ids[0] ?? "empty"}:${ids.length}`;
}

interface StoredBatch {
  readonly ids: readonly MessageId[];
}

export function createClassifyStages(
  deps: Pick<
    ScanPipelineDeps,
    | "uow"
    | "provider"
    | "classifier"
    | "clock"
    | "workspaceId"
    | "accountId"
    | "classifyConcurrency"
    | "onBatchProcessed"
  >,
  inHand: Map<MessageId, IncomingMessage> = new Map(),
): {
  readonly classify: Stage<StoredBatch, StoredBatch>;
  readonly signals: Stage<StoredBatch, number>;
} {
  const { uow, workspaceId, accountId } = deps;
  const classify = new ClassifyBatch({
    uow,
    classifier: deps.classifier,
    clock: deps.clock,
    content: contentSource(deps.provider, { workspaceId, accountId }, inHand),
  });
  const detect = new DetectSignals({ uow, clock: deps.clock });
  const never: CancelSignal = {
    aborted: false,
    addEventListener: () => {},
    removeEventListener: () => {},
  };
  const classifyStage: Stage<StoredBatch, StoredBatch> = {
    name: "classify",
    concurrency: deps.classifyConcurrency ?? 1,
    process: async (item) => {
      if (item.ids.length === 0) return ok(item);
      const done = await classify.execute({ workspaceId, messageIds: item.ids }, never);
      if (!done.ok) return err(done.error);
      for (const id of item.ids) inHand.delete(id);
      return ok(item);
    },
  };
  const signalsStage: Stage<StoredBatch, number> = {
    name: "signals",
    concurrency: 1,
    process: async (item) => {
      if (item.ids.length === 0) return ok(0);
      const found = await detect.execute({ workspaceId, accountId, messageIds: item.ids }, never);
      if (!found.ok) return err(found.error);
      await deps.onBatchProcessed?.(item.ids.length);
      return ok(found.value.length);
    },
  };

  return { classify: classifyStage, signals: signalsStage };
}

/** The page in hand first, then the provider; nothing read here is stored. */
function contentSource(
  provider: Pick<MailReader, "fetchMessages">,
  owner: Pick<ScanPipelineDeps, "workspaceId" | "accountId">,
  inHand: ReadonlyMap<MessageId, IncomingMessage>,
): ContentSource {
  return {
    async fetch(ids, signal) {
      const known = ids.flatMap((id) => inHand.get(id) ?? []);
      const rest = ids.filter((id) => !inHand.has(id));
      if (rest.length === 0) return ok(known);
      const again = await provider.fetchMessages(rest, signal);
      if (!again.ok) return err(again.error as DomainError);
      return ok([...known, ...again.value.flatMap((m) => sanitizeIncoming(m, owner))]);
    },
  };
}

const encode = (c: SyncCursor): SyncCursor => ({
  scope: SCAN_PIPELINE_NAME,
  token: JSON.stringify([c.scope, c.token]),
});
function decode(c: SyncCursor | null): SyncCursor | null {
  if (!c) return null;
  try {
    const [scope, token] = JSON.parse(c.token) as [string, string];
    return { scope, token };
  } catch {
    return null;
  }
}

export const scanCursorCodec: CursorCodec = { scope: SCAN_PIPELINE_NAME, encode, decode };
