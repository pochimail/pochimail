import { createLogger } from "@pochimail/logger/logger";
import type { Timer } from "@pochimail/pipeline/event-batching";
import {
  DEMO_PACED_PAGE_SIZE,
  demoDocuments,
  demoFirstRun,
  demoScale,
  demoScanPaceMs,
} from "../shared/demo.ts";
import type { Handlers } from "../shared/ipc/server.ts";
import { serveRpc } from "../shared/ipc/server.ts";
import { UNAVAILABLE_STATUS } from "../shared/models-status.ts";
import { createPlatformAdapter } from "../shared/platform.ts";
import { DEFAULT_APP_SETTINGS } from "../shared/settings.ts";
import { DATABASE_CLOSED } from "../shared/worker-shutdown.ts";
import { createWorkerApp } from "./app.ts";
import { createMainPowerMonitor } from "./environment/power-adapter.ts";
import { createWindowActivity } from "./environment/window-activity-adapter.ts";
import { createModelHostClient } from "./models/model-host-client.ts";
import { acceptPorts } from "./ports.ts";
import { createAccountsRuntime } from "./runtime/accounts-runtime.ts";
import { e2eNetwork, e2eOpenBrowser } from "./runtime/e2e-network.ts";
import { acceptStart, type WorkerStart } from "./start.ts";

// Runs inside Electron's utilityProcess: the composition root of the app (M4-02).
const platform = createPlatformAdapter(process.platform, process.cwd());
const timer: Timer = {
  set: (fn, ms) => {
    const handle = setTimeout(fn, ms);
    return () => clearTimeout(handle);
  },
};
const logger = createLogger({
  sink: {
    write: (record) =>
      console.warn(
        JSON.stringify({ level: record.level, message: record.message, ...record.fields }),
      ),
  },
});

// A graceful shutdown from main releases the database handle before the worker stops.
let closeDatabase: (() => Promise<void>) | undefined;
let shuttingDown = false;
const requestShutdown = (): void => {
  shuttingDown = true;
  const close = closeDatabase;
  closeDatabase = undefined;
  const closed = close?.() ?? Promise.resolve();
  // Main waits for this before it stops the process, so the handle is never cut off mid-close. Also sent when no database is open, so main never waits out the grace period for nothing.
  void closed.catch(() => undefined).then(() => process.parentPort.postMessage(DATABASE_CLOSED));
};

// Models run in their own process; main hands this worker a new port every time that process (re)starts.
const modelHost = createModelHostClient({ timer });
// Main tells the worker what its window is doing, so polling can slow down or stop (ADR 0004).
const windowActivity = createWindowActivity();
// Main reports the machine's power state; scans slow down or pause from it.
const power = createMainPowerMonitor();
process.parentPort.on("message", (event) => {
  const type = (event.data as { type?: unknown } | null | undefined)?.type;
  if (type === "window-activity") windowActivity.receive(event.data);
  if (type === "shutdown") requestShutdown();
  if (type === "model-host-unavailable") modelHost.markUnavailable();
  if (type === "power") power.receive(event.data);
  if (type !== "model-port") return;
  const port = event.ports[0];
  if (port === undefined) return;
  modelHost.attach({
    post: (message) => port.postMessage(message),
    onMessage: (handler) => port.on("message", (portEvent) => handler(portEvent.data)),
    onClose: (handler) => port.on("close", handler),
    close: () => port.close(),
  });
  port.start();
});

// The database key and the keychain-backed SecretStore come from main in one start message.
const started = new Promise<WorkerStart>((resolve) => acceptStart(process.parentPort, resolve));

// Only accounts are real so far; every other query answers empty until its adapters land. Demo mode (dev/E2E) has fixture data.
const emptyHandlers: Handlers = {
  procedures: {
    "app.state": () => ({ status: "ready", hasConnectedAccount: false, needsReauth: [] }),
    "models.status": () => UNAVAILABLE_STATUS,
    "models.retry": () => undefined,
    "models.select": () => false,
    "models.verify": () => undefined,
    "models.delete": () => undefined,
    "device.name": () => platform.deviceName(),
    "accounts.list": () => [],
    "accounts.connect": () => ({ status: "failed" as const, reason: "unknown" as const }),
    "overview.get": () => ({
      scanned: 0,
      toReview: 0,
      waiting: 0,
      deadlines: 0,
      important: 0,
      oldestWaitingDays: 0,
      cleanable: [],
      figures: {
        archived: 0,
        savedCount: 0,
        savedSize: 0,
        deletableSize: 0,
        unsubscribed: 0,
        totalSize: 0,
        mailboxSize: 0,
      },
    }),
    // Without storage there is no account, so Review has counts only and no session to apply a choice.
    "review.get": () => ({
      toReview: 0,
      waiting: 0,
      deadlines: 0,
      important: 0,
      cleanable: [],
      noAccount: true,
    }),
    "mailbox.types": () => ({
      personal: 0,
      transactional: 0,
      notification: 0,
      newsletter: 0,
      promotion: 0,
    }),
    "mailbox.arrivals": () => [],
    "mailbox.topics": () => [],
    "mailbox.unclassified": () => 0,
    "scan.status": () => [],
    "sync.status": () => [],
    "sync.now": () => ({ results: [] }),
    "digest.get": () => ({ ready: false, itemCount: 0, archived: 0, saved: 0, unsubscribed: 0 }),
    "settings.get": () => DEFAULT_APP_SETTINGS,
  },
  subscriptions: {
    "app.events": () => undefined,
    "scan.progress": () => undefined,
  },
};

/** Without storage there is no sign-in to run: say why instead of answering a generic failure after a click. */
const unavailableHandlers: Handlers = {
  ...emptyHandlers,
  procedures: {
    ...emptyHandlers.procedures,
    "accounts.connect": () => ({
      status: "failed" as const,
      reason: "storage-unavailable" as const,
    }),
  },
};

/**
 * Demo mode has no Google: "connecting" answers with the first fixture account, so onboarding can be tried end to end.
 * In first-run demo mode (E2E) no account is visible until that connect, as in a fresh install. Removing an account hides it.
 */
const withDemoConnect = (demo: Handlers, firstRun: boolean): Handlers => {
  let connected = !firstRun;
  const removed = new Set<string>();
  const list = async (): Promise<
    Awaited<ReturnType<NonNullable<Handlers["procedures"]["accounts.list"]>>>
  > =>
    connected
      ? ((await demo.procedures["accounts.list"]?.(undefined)) ?? []).filter(
          (account) => !removed.has(account.id),
        )
      : [];
  return {
    ...demo,
    procedures: {
      ...demo.procedures,
      "accounts.list": list,
      "app.state": async () => ({
        status: "ready" as const,
        hasConnectedAccount: (await list()).length > 0,
        needsReauth: [],
      }),
      "accounts.connect": async () => {
        connected = true;
        removed.clear();
        const [first] = await list();
        return first === undefined
          ? { status: "failed" as const, reason: "unknown" as const }
          : { status: "connected" as const, accountId: first.id };
      },
      // Demo accounts have no provider to revoke at: a removal only hides the account.
      "accounts.remove": async ({ accountId }) => {
        if (!(await list()).some((account) => account.id === accountId))
          return { status: "failed" as const, reason: "not-found" as const };
        removed.add(accountId);
        return { status: "removed" as const, remoteRevoked: true };
      },
    },
  };
};

/** The real app over the empty answers; with no database key or an unopenable file they stay empty. */
const realHandlers = async (): Promise<Handlers> => {
  const start = await started;
  const network = e2eNetwork(process.env);
  const openBrowser = e2eOpenBrowser(process.env);
  const app = createAccountsRuntime(openBrowser === undefined ? start : { ...start, openBrowser }, {
    env: process.env,
    timer,
    logger,
    deviceName: () => platform.deviceName(),
    classifier: modelHost.classifier,
    ...(network === undefined ? {} : { network }),
    activity: windowActivity,
    models: modelHost.models,
    power: power.monitor,
    sendNotification: (message) => process.parentPort.postMessage(message),
    clearClassifierCache: () => void modelHost.clearCache(),
  });
  if (app === undefined) return unavailableHandlers;
  closeDatabase = app.close;
  if (shuttingDown) requestShutdown();
  return {
    procedures: { ...emptyHandlers.procedures, ...app.handlers.procedures },
    subscriptions: { ...emptyHandlers.subscriptions, ...app.handlers.subscriptions },
  };
};

const scale = demoScale(process.env.POCHIMAIL_DEMO);
const pageDelayMs = demoScanPaceMs(process.env.POCHIMAIL_DEMO_SCAN_PACE_MS);
const documentCount = demoDocuments(process.env.POCHIMAIL_DEMO_DOCUMENTS);
const paceOptions = {
  ...(pageDelayMs === undefined ? {} : { pageDelayMs, pageSize: DEMO_PACED_PAGE_SIZE }),
  ...(documentCount === undefined ? {} : { documents: documentCount }),
};
const handlers: Promise<Handlers> =
  scale === undefined
    ? realHandlers()
    : import("./fixture-adapters.ts")
        .then(({ createFixtureAdapters }) =>
          createFixtureAdapters({
            scale,
            timer,
            logger,
            deviceName: () => platform.deviceName(),
            classifier: modelHost.classifier,
            newJobId: () => crypto.randomUUID(),
            ...paceOptions,
          }),
        )
        .then((adapters) =>
          withDemoConnect(
            createWorkerApp({ ...adapters, power: power.monitor, activity: windowActivity })
              .handlers,
            demoFirstRun(process.env.POCHIMAIL_DEMO_FIRST_RUN),
          ),
        )
        .catch(() => {
          logger.error("demo data failed to load", { operation: "start" });
          return emptyHandlers;
        });

acceptPorts(process.parentPort, (port) => {
  let dispose: (() => void) | undefined;
  let closed = false;
  void handlers.then((ready) => {
    if (closed) return;
    dispose = serveRpc(
      {
        post: (message) => port.postMessage(message),
        onMessage: (handler) => port.on("message", (portEvent) => handler(portEvent.data)),
        onClose: (handler) => port.on("close", handler),
        close: () => port.close(),
      },
      ready,
    );
    port.start();
  });
  return () => {
    closed = true;
    dispose?.();
  };
});
