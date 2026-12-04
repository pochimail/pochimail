import { ListAccounts } from "@pochimail/accounts/use-cases/list-accounts";
import type { Classifier } from "@pochimail/classification/ports/classifier";
import type { Clock } from "@pochimail/kernel/clock";
import type { WorkspaceId } from "@pochimail/kernel/ids";
import type { Logger } from "@pochimail/logger/logger";
import type { Timer } from "@pochimail/pipeline/event-batching";
import type { EventBus } from "@pochimail/pipeline/event-bus";
import type { DomainEvent } from "@pochimail/workflows/events";
import type { WorkflowUnitOfWork } from "@pochimail/workflows/ports/unit-of-work";
import { ReclassifyUnsure } from "@pochimail/workflows/use-cases/reclassify-unsure";
import type { EventOf } from "#shared/ipc/contract.ts";
import type { ModelsStatus } from "#shared/models-status.ts";
import type { ManageSettings } from "../common/manage-settings.ts";
import type { ModelsControl } from "./model-host-client.ts";

const POLL_MS = 2_000;

/**
 * Starts the model download once a person has signed in (so Setup is never blocked) and tells every screen when the
 * status changes. Polls the host only while there is something to follow; `start` is safe to call again.
 */
export function createModelsWatch(options: {
  readonly models: ModelsControl;
  readonly timer: Timer;
  readonly emit: (event: EventOf<"app.events">) => void;
  /** The generative model the person picked, from the saved settings. */
  readonly choice: () => Promise<string | undefined>;
  /** Once per run of the app, when the models are ready. */
  readonly onReady?: () => void;
}) {
  let last: ModelsStatus | undefined;
  let cancel: (() => void) | undefined;
  let announcedReady = false;

  const announce = (before: ModelsStatus | undefined, now: ModelsStatus): void => {
    if (
      before !== undefined &&
      now.state === before.state &&
      now.receivedBytes === before.receivedBytes
    )
      return;
    if (now.state === "downloading" && before?.state !== "downloading")
      options.emit({ type: "ModelDownloadStarted" });
    if (now.state === "failed" && before?.state !== "failed")
      options.emit({ type: "ModelDownloadFailed" });
    options.emit({ type: "ModelsStatusChanged" });
  };

  const poll = async (): Promise<void> => {
    cancel = undefined;
    const now = await options.models.status();
    announce(last, now);
    last = now;
    if (now.state === "ready" && !announcedReady) {
      announcedReady = true;
      options.onReady?.();
    }
    if (now.state === "downloading" || now.state === "verifying" || now.state === "paused-offline")
      cancel = options.timer.set(() => void poll(), POLL_MS);
  };

  // A restarted host was told to start again: look at once, which also resumes the polling.
  options.models.onRestart(() => void poll());
  return {
    /** After sign-in, and at launch when an account already exists. */
    async start(): Promise<void> {
      await options.models.start(await options.choice());
      if (cancel === undefined) await poll();
    },
    async retry(): Promise<void> {
      await this.change(() => options.models.retry());
    },
    /** Runs a change on the models, then looks again, so the screens learn of it and a download is followed. */
    async change<T>(action: () => Promise<T>): Promise<T> {
      const result = await action();
      if (cancel === undefined) await poll();
      return result;
    },
  };
}

/**
 * Wires the watch to the worker: the models start when an account connects, and at launch when one already exists.
 * `emit` is attached once the handlers exist, which is what the screens listen to.
 */
export function wireModels(options: {
  readonly models: ModelsControl;
  readonly timer: Timer;
  readonly bus: Pick<EventBus<DomainEvent>, "subscribe">;
  readonly uow: WorkflowUnitOfWork;
  readonly workspaceId: WorkspaceId;
  readonly classifier: Classifier;
  readonly clock: Clock;
  readonly logger: Logger;
  readonly settings: ManageSettings;
}) {
  const { uow, workspaceId, classifier, clock } = options;
  /** Mail the rules-only pass left unsure gets a second look with the models, without a new full scan. */
  const reclassify = async (): Promise<void> => {
    const accounts = await new ListAccounts({ uow }).execute(workspaceId);
    if (!accounts.ok) return;
    for (const account of accounts.value) {
      const done = await new ReclassifyUnsure({
        uow,
        classifier,
        clock,
        workspaceId,
        accountId: account.id,
      })
        .execute(new AbortController().signal)
        .catch(() => undefined);
      if (done === undefined || !done.ok)
        options.logger.error("reclassify failed", { operation: "models.reclassify" });
    }
  };
  let emit: (event: EventOf<"app.events">) => void = () => undefined;
  const watch = createModelsWatch({
    models: options.models,
    timer: options.timer,
    emit: (event) => emit(event),
    choice: async () => {
      const current = await options.settings.get(options.workspaceId);
      return current.ok ? (current.value.aiModel ?? undefined) : undefined;
    },
    onReady: () => void reclassify(),
  });
  options.bus.subscribe("AccountStateChanged", async (event) => {
    if (event.payload.state === "connected") await watch.start();
  });
  void new ListAccounts({ uow: options.uow }).execute(options.workspaceId).then((listed) => {
    if (listed.ok && listed.value.length > 0) void watch.start();
  });
  return {
    control: {
      status: () => options.models.status(),
      retry: () => watch.retry(),
      select: (modelId: string | null) => watch.change(() => options.models.select(modelId)),
      verify: () => watch.change(() => options.models.verify()),
      remove: (modelId: string) => watch.change(() => options.models.remove(modelId)),
    },
    attach: (next: typeof emit) => {
      emit = next;
    },
  };
}
