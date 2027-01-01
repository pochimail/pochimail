import type { Result } from "@pochimail/kernel/result";
import type { Logger } from "@pochimail/logger/logger";
import type { Timer } from "@pochimail/pipeline/event-batching";
import type { MessageChannelMain, WebContents } from "electron";
import { causeName } from "#shared/cause-name.ts";
import type { EmailApps } from "#shared/ipc/open-browser.ts";
import { databaseClosedSchema } from "#shared/worker-shutdown.ts";
import { type HostProcess, superviseModelHost } from "./model-host-supervisor.ts";
import type { SecretVault } from "./secret-vault.ts";
import type { DatabaseKeyError } from "./storage-key.ts";
import { linkWorkerOnEveryLoad } from "./worker-link.ts";
import { bootWorker } from "./worker-start.ts";

const MAX_RESTARTS = 3;
const STABLE_MS = 60_000;
const SHUTDOWN_GRACE_MS = 3_000;

type WindowPort = {
  webContents: Pick<WebContents, "on" | "off" | "postMessage" | "reload" | "isDestroyed">;
  once: (event: "closed", listener: () => void) => unknown;
};

type WorkerLifecyclePorts<W extends WindowPort = WindowPort> = {
  forkWorker: () => HostProcess;
  forkModelHost: () => HostProcess;
  createChannel: () => MessageChannelMain;
  timer: Timer;
  secrets: SecretVault;
  databasePath: string;
  appVersion: string;
  loadKey: () => Promise<Result<Buffer | undefined, DatabaseKeyError>>;
  openExternal: (url: string) => Promise<void>;
  chooseFolder?: () => Promise<string | null>;
  emailApps?: EmailApps;
  attachToWorker?: (worker: HostProcess, window: W) => () => void;
  logger: Logger;
};

type Running = {
  worker: HostProcess;
  stop: () => void;
  exited: Promise<void>;
  databaseClosed: Promise<void>;
  booted: Promise<boolean>;
};

export const createWorkerLifecycle = <W extends WindowPort>(ports: WorkerLifecyclePorts<W>) => {
  const { logger, timer } = ports;
  const closers = new Set<() => Promise<void>>();

  const connect = (window: W): void => {
    let closing: Promise<void> | undefined;
    let restarts = 0;
    let current: Running | undefined;

    const launch = (): void => {
      const worker = ports.forkWorker();
      const modelHost = superviseModelHost({
        fork: ports.forkModelHost,
        worker,
        createChannel: ports.createChannel,
        timer,
        logger,
      });
      const unlink = linkWorkerOnEveryLoad(window.webContents, worker, ports.createChannel);
      const detach = ports.attachToWorker?.(worker, window);
      let cancelStable = (): void => undefined;
      let stopped = false;
      let markExited = (): void => undefined;
      let markClosed = (): void => undefined;
      const running: Running = {
        worker,
        stop: () => {
          modelHost.stop();
          unlink();
          detach?.();
          stopped = true;
          cancelStable();
        },
        exited: new Promise((resolve) => (markExited = resolve)),
        databaseClosed: new Promise((resolve) => (markClosed = resolve)),
        booted: bootWorker({
          worker,
          secrets: ports.secrets,
          databasePath: ports.databasePath,
          appVersion: ports.appVersion,
          loadKey: ports.loadKey,
          createChannel: ports.createChannel,
          openExternal: ports.openExternal,
          ...(ports.chooseFolder === undefined ? {} : { chooseFolder: ports.chooseFolder }),
          ...(ports.emailApps === undefined ? {} : { emailApps: ports.emailApps }),
          logger,
        }).catch((cause: unknown) => {
          logger.error(`worker start failed (${causeName(cause)})`, {
            operation: "start",
            code: "storage.failed",
          });
          return false;
        }),
      };
      current = running;
      void running.booted.then((started) => {
        if (!started || stopped) return;
        cancelStable = timer.set(() => {
          restarts = 0;
        }, STABLE_MS);
      });
      worker.on("message", (message) => {
        if (databaseClosedSchema.safeParse(message).success) markClosed();
      });
      worker.on("exit", () => {
        running.stop();
        markExited();
        void running.booted.then((started) => {
          if (started && closing === undefined && current === running) restart();
        });
      });
    };

    const restart = (): void => {
      restarts += 1;
      if (restarts > MAX_RESTARTS) {
        logger.error("worker keeps failing, giving up", { operation: "worker" });
        current = undefined;
        return;
      }
      logger.warn("worker exited, restarting", { operation: "worker" });
      launch();
      if (!window.webContents.isDestroyed()) window.webContents.reload();
    };

    const close = (): Promise<void> => {
      closing ??= (async () => {
        const running = current;
        current = undefined;
        if (running === undefined) return;
        try {
          running.stop();
        } catch (cause) {
          logger.warn(`worker teardown failed (${causeName(cause)})`, { operation: "worker" });
        }
        running.worker.postMessage({ type: "shutdown" }, []);
        await new Promise<void>((resolve) => {
          const cancel = timer.set(resolve, SHUTDOWN_GRACE_MS);
          void Promise.race([running.databaseClosed, running.exited]).then(() => {
            cancel();
            resolve();
          });
        });
        running.worker.kill();
      })();
      void closing.finally(() => closers.delete(close));
      return closing;
    };

    closers.add(close);
    window.once("closed", () => void close());
    launch();
  };

  return {
    connect,
    shutdown: async (): Promise<void> => {
      await Promise.all([...closers].map((close) => close()));
    },
  };
};

export type WorkerLifecycle<W extends WindowPort = WindowPort> = ReturnType<
  typeof createWorkerLifecycle<W>
>;
