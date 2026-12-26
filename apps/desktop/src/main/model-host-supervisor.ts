import type { Logger } from "@pochimail/logger/logger";
import type { Timer } from "@pochimail/pipeline/event-batching";
import type { MessageChannelMain, MessagePortMain } from "electron";
import { hostPongSchema } from "#shared/model-host-protocol.ts";

export interface HostProcess {
  postMessage(message: unknown, transfer?: MessagePortMain[]): void;
  on(event: "message", listener: (message: unknown) => void): void;
  on(event: "exit", listener: (code: number) => void): void;
  kill(): void;
}

interface ModelHostSupervisorOptions {
  fork: () => HostProcess;
  worker: { postMessage: (message: unknown, transfer: MessagePortMain[]) => void };
  createChannel: () => Pick<MessageChannelMain, "port1" | "port2">;
  timer: Timer;
  logger: Logger;
  healthIntervalMs?: number;
  initialBackoffMs?: number;
  maxBackoffMs?: number;
  stableMs?: number;
  maxConsecutiveFailures?: number;
}

interface ModelHostSupervisor {
  stop(): void;
}

const MAX_UNANSWERED_PINGS = 12;

const logRestart = (logger: Logger, reason: string, exitCode: number | undefined): void =>
  logger.warn(`model host ${reason}, restarting`, {
    operation: "model-host",
    ...(exitCode === undefined ? {} : { code: exitCode }),
  });

export const superviseModelHost = (options: ModelHostSupervisorOptions): ModelHostSupervisor => {
  const healthIntervalMs = options.healthIntervalMs ?? 5_000;
  const initialBackoffMs = options.initialBackoffMs ?? 500;
  const maxBackoffMs = options.maxBackoffMs ?? 15_000;
  const stableMs = options.stableMs ?? 30_000;
  const maxFailures = options.maxConsecutiveFailures ?? 5;
  let failures = 0;
  let stopped = false;
  let backoffMs = initialBackoffMs;
  let cancelRestart: (() => void) | undefined;
  let current: { host: HostProcess; cancelTimers: () => void } | undefined;

  const start = (): void => {
    if (stopped) return;
    const host = options.fork();
    const cancels = new Set<() => void>();
    const cancelTimers = (): void => {
      for (const cancel of cancels) cancel();
      cancels.clear();
    };
    const entry = { host, cancelTimers };
    current = entry;

    const { port1, port2 } = options.createChannel();
    host.postMessage({ type: "port" }, [port2]);
    options.worker.postMessage({ type: "model-port" }, [port1]);

    let ping = 0;
    let unanswered = 0;
    let answeredOnce = false;
    let exited = false;
    const lost = (reason: "exited" | "unresponsive", exitCode?: number): void => {
      if (exited) return;
      exited = true;
      cancelTimers();
      if (current === entry) current = undefined;
      if (reason === "unresponsive") host.kill();
      if (stopped) return;
      failures += 1;
      if (failures >= maxFailures) {
        options.logger.error("model host keeps failing, giving up", { operation: "model-host" });
        options.worker.postMessage({ type: "model-host-unavailable" }, []);
        return;
      }
      logRestart(options.logger, reason, exitCode);
      const delay = backoffMs;
      backoffMs = Math.min(backoffMs * 2, maxBackoffMs);
      cancelRestart = options.timer.set(start, delay);
    };
    host.on("exit", (code) => lost("exited", code));
    host.on("message", (message) => {
      if (!hostPongSchema.safeParse(message).success) return;
      unanswered = 0;
      if (answeredOnce || exited) return;
      answeredOnce = true;
      cancels.add(
        options.timer.set(() => {
          backoffMs = initialBackoffMs;
          failures = 0;
        }, stableMs),
      );
    });

    const beat = (): void => {
      if (exited || stopped) return;
      if (unanswered >= MAX_UNANSWERED_PINGS) {
        lost("unresponsive");
        return;
      }
      unanswered += 1;
      host.postMessage({ type: "ping", n: ping++ });
      cancels.add(options.timer.set(beat, healthIntervalMs));
    };
    cancels.add(options.timer.set(beat, healthIntervalMs));
  };

  start();
  return {
    stop() {
      stopped = true;
      cancelRestart?.();
      current?.cancelTimers();
      current?.host.kill();
      current = undefined;
    },
  };
};
