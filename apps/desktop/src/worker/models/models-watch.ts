import type { Timer } from "@pochimail/pipeline/event-batching";
import type { EventOf } from "#shared/ipc/contract.ts";
import type { ModelsStatus } from "#shared/models-status.ts";
import type { ModelsControl } from "./model-host-client.ts";

const POLL_MS = 2_000;

export function createModelsWatch(options: {
  readonly models: ModelsControl;
  readonly timer: Timer;
  readonly emit: (event: EventOf<"app.events">) => void;
  readonly choice: () => Promise<string | undefined>;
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

  options.models.onRestart(() => void poll());
  return {
    async start(): Promise<void> {
      await options.models.start(await options.choice());
      if (cancel === undefined) await poll();
    },
    async retry(): Promise<void> {
      await this.change(() => options.models.retry());
    },
    async change<T>(action: () => Promise<T>): Promise<T> {
      const result = await action();
      if (cancel === undefined) await poll();
      return result;
    },
  };
}
