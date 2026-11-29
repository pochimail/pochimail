import type { Logger } from "@pochimail/logger/logger";
import type { Timer } from "@pochimail/pipeline/event-batching";
import type { MessageChannelMain, MessagePortMain } from "electron";
import { hostPongSchema } from "../shared/model-host-protocol.ts";

/** The slice of a `utilityProcess` the supervisor drives. */
export interface HostProcess {
  postMessage(message: unknown, transfer?: MessagePortMain[]): void;
  on(event: "message", listener: (message: unknown) => void): void;
  on(event: "exit", listener: (code: number) => void): void;
  kill(): void;
}

export interface ModelHostSupervisorOptions {
  fork: () => HostProcess;
  /** The worker the model port is handed to. */
  worker: { postMessage: (message: unknown, transfer: MessagePortMain[]) => void };
  createChannel: () => Pick<MessageChannelMain, "port1" | "port2">;
  timer: Timer;
  logger: Logger;
  /** Time between pings; a host that has not answered the previous ping by the next one is killed and restarted. */
  healthIntervalMs?: number;
  /** Restart delays: first, then doubling up to `maxBackoffMs`; reset once a host stayed up for `stableMs`. */
  initialBackoffMs?: number;
  maxBackoffMs?: number;
  stableMs?: number;
  /** After this many hosts in a row that died before `stableMs`, stop restarting and tell the worker the model is unavailable. */
  maxConsecutiveFailures?: number;
}

export interface ModelHostSupervisor {
  /** Stops watching and kills the host. */
  stop(): void;
}

/** Closed facts only: why the host went away and its exit code (ADR 0014). */
const logRestart = (logger: Logger, reason: string, exitCode: number | undefined): void =>
  logger.warn(`model host ${reason}, restarting`, {
    operation: "model-host",
    ...(exitCode === undefined ? {} : { code: exitCode }),
  });

/**
 * Keeps one model host process alive for one worker: forks it, gives host and worker the two ends of a private port,
 * pings it, and restarts it (with a growing delay) when it exits or stops answering. Each restart hands the worker a new
 * port; the worker never restarts and keeps its scan going (ADR 0002). No mail data passes through here.
 */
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
    let answered = true;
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
      if (hostPongSchema.safeParse(message).success) answered = true;
    });

    const beat = (): void => {
      if (exited || stopped) return;
      if (!answered) {
        lost("unresponsive");
        return;
      }
      answered = false;
      host.postMessage({ type: "ping", n: ping++ });
      cancels.add(options.timer.set(beat, healthIntervalMs));
    };
    cancels.add(options.timer.set(beat, healthIntervalMs));
    cancels.add(
      options.timer.set(() => {
        backoffMs = initialBackoffMs;
        failures = 0;
      }, stableMs),
    );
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
