import type { Result } from "@pochimail/kernel/result";
import type { Logger } from "@pochimail/logger/logger";
import type { Timer } from "@pochimail/pipeline/event-batching";
import type { MessageChannelMain, WebContents } from "electron";
import { causeName } from "#shared/cause-name.ts";
import { cliIdleSchema } from "#shared/cli-socket.ts";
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
  attachToWorker?: (worker: HostProcess) => () => void;
  attachWindow?: (worker: HostProcess, window: W) => () => void;
  onIdle?: () => void;
  logger: Logger;
};

type Running<W> = {
  worker: HostProcess;
  stop: () => void;
  exited: Promise<void>;
  databaseClosed: Promise<void>;
  booted: Promise<boolean>;
  show: (window: W) => void;
};

/** One worker and the window on it, if any. */
type Session<W> = {
  close: () => Promise<void>;
  shown: () => boolean;
  booted: () => Promise<boolean>;
  show: (window: W) => void;
};

export const createWorkerLifecycle = <W extends WindowPort>(ports: WorkerLifecyclePorts<W>) => {
  const { logger, timer } = ports;
  const closers = new Set<() => Promise<void>>();
  const sessions = new Set<Session<W>>();
  let everShown = false;

  const open = (): Session<W> => {
    let window: W | undefined;
    let closing: Promise<void> | undefined;
    let restarts = 0;
    let current: Running<W> | undefined;

    const launch = (): void => {
      const worker = ports.forkWorker();
      const modelHost = superviseModelHost({
        fork: ports.forkModelHost,
        worker,
        createChannel: ports.createChannel,
        timer,
        logger,
      });
      const detach = ports.attachToWorker?.(worker);
      let hide = (): void => undefined;
      // Nobody is looking until a window says otherwise.
      if (window === undefined)
        worker.postMessage({ type: "window-activity", state: "hidden" }, []);
      let cancelStable = (): void => undefined;
      let stopped = false;
      let markExited = (): void => undefined;
      let markClosed = (): void => undefined;
      const running: Running<W> = {
        worker,
        show: (shown) => {
          const unlink = linkWorkerOnEveryLoad(shown.webContents, worker, ports.createChannel);
          const leave = ports.attachWindow?.(worker, shown);
          hide = () => {
            unlink();
            leave?.();
          };
        },
        stop: () => {
          modelHost.stop();
          hide();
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
      if (window !== undefined) running.show(window);
      void running.booted.then((started) => {
        if (!started) sessions.delete(session);
        if (!started || stopped) return;
        cancelStable = timer.set(() => {
          restarts = 0;
        }, STABLE_MS);
      });
      worker.on("message", (message) => {
        if (databaseClosedSchema.safeParse(message).success) markClosed();
        if (cliIdleSchema.safeParse(message).success) ports.onIdle?.();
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
        sessions.delete(session);
        return;
      }
      logger.warn("worker exited, restarting", { operation: "worker" });
      launch();
      if (window !== undefined && !window.webContents.isDestroyed()) window.webContents.reload();
    };

    const close = (): Promise<void> => {
      closing ??= (async () => {
        sessions.delete(session);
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

    const session: Session<W> = {
      shown: () => window !== undefined,
      booted: () => current?.booted ?? Promise.resolve(false),
      close: () => close(),
      show: (next) => {
        everShown = true;
        window = next;
        current?.show(next);
        next.once("closed", () => void close());
      },
    };
    sessions.add(session);
    closers.add(close);
    launch();
    return session;
  };

  return {
    /** Gives the window the worker already running without one, or a worker of its own. */
    connect: (window: W): void =>
      ([...sessions].find((session) => !session.shown()) ?? open()).show(window),
    /** Runs a worker with no window, unless one runs already. False when it could not start. */
    start: (): Promise<boolean> => {
      const [session = open()] = sessions;
      return session.booted();
    },
    /**
     * Nobody needs a worker without a window any more. True when the app never had a window, so it
     * may quit; otherwise only that worker stops.
     */
    rest: (): boolean => {
      const open = [...sessions];
      if (open.some((session) => session.shown())) return false;
      if (!everShown) return true;
      for (const session of open) void session.close();
      return false;
    },
    shutdown: async (): Promise<void> => {
      await Promise.all([...closers].map((close) => close()));
    },
  };
};

export type WorkerLifecycle<W extends WindowPort = WindowPort> = ReturnType<
  typeof createWorkerLifecycle<W>
>;
