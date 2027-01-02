import { dirname } from "node:path";
import { offered } from "@pochimail/providers/registry";
import { e2eNetwork, e2eOpenBrowser } from "#providers/e2e-network.ts";
import { causeName } from "#shared/cause-name.ts";
import { CLI_IDLE, CLI_SOCKET_ENABLED } from "#shared/cli-socket.ts";
import { type DemoScale, demoScale } from "#shared/demo.ts";
import { type Handlers, serveRpc } from "#shared/ipc/server.ts";
import { UNAVAILABLE_STATUS } from "#shared/models-status.ts";
import { createProcessLogger } from "#shared/process-logger.ts";
import { processTimer } from "#shared/process-timer.ts";
import { DEFAULT_APP_SETTINGS } from "#shared/settings.ts";
import { DATABASE_CLOSED } from "#shared/worker-shutdown.ts";
import { type CliServer, openCliServer } from "./cli-server.ts";
import { createMainPowerMonitor } from "./environment/power-adapter.ts";
import { createWindowActivity } from "./environment/window-activity-adapter.ts";
import { createModelHostClient } from "./models/model-host-client.ts";
import { acceptPorts, fromUtilityPort } from "./ports.ts";
import { createAccountsRuntime } from "./runtime/accounts-runtime.ts";
import { withSignInNotices } from "./sign-in-notices.ts";
import { acceptStart, type WorkerStart } from "./start.ts";

const logger = createProcessLogger();

let closeDatabase: (() => Promise<void>) | undefined;
let shuttingDown = false;
let cli: CliServer | undefined;
const requestShutdown = (): void => {
  shuttingDown = true;
  cli?.close();
  const close = closeDatabase;
  closeDatabase = undefined;
  const closed = close?.() ?? Promise.resolve();
  void closed
    .catch((cause: unknown) => {
      logger.error(`database did not close (${causeName(cause)})`);
    })
    .then(() => process.parentPort.postMessage(DATABASE_CLOSED));
};

const modelHost = createModelHostClient({ timer: processTimer });
const windowActivity = createWindowActivity();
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
  modelHost.attach(fromUtilityPort(port));
  port.start();
});

declare const __POCHIMAIL_DEMO__: boolean | undefined;

const started = new Promise<WorkerStart>((resolve) => acceptStart(process.parentPort, resolve));

const undamagedStorage = () => ({ damaged: false });

const emptyHandlers: Handlers = {
  procedures: {
    "app.state": () => ({ status: "ready", hasConnectedAccount: false, needsReauth: [] }),
    "storage.state": undamagedStorage,
    "models.status": () => UNAVAILABLE_STATUS,
    "models.retry": () => undefined,
    "models.verify": () => undefined,
    "models.delete": () => undefined,
    "accounts.list": () => [],
    "accounts.providers": () => ({ available: offered(() => false) }),
    "accounts.connect": () => ({ status: "failed" as const, reason: "unknown" as const }),
    "overview.get": () => ({
      scanned: 0,
      toReview: 0,
      waiting: 0,
      deadlines: 0,
      important: 0,
      oldestWaitingDays: 0,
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

const unavailableHandlers: Handlers = {
  ...emptyHandlers,
  procedures: {
    ...emptyHandlers.procedures,
    "app.state": () => ({
      status: "locked" as const,
      hasConnectedAccount: false,
      needsReauth: [],
    }),
    "accounts.connect": () => ({
      status: "failed" as const,
      reason: "storage-unavailable" as const,
    }),
  },
};

const damagedHandlers: Handlers = {
  ...unavailableHandlers,
  procedures: { ...unavailableHandlers.procedures, "storage.state": () => ({ damaged: true }) },
};

const realHandlers = async (): Promise<Handlers> => {
  const start = await started;
  const network = e2eNetwork(process.env);
  const openBrowser = e2eOpenBrowser(process.env);
  let damaged = false;
  const app = createAccountsRuntime(openBrowser === undefined ? start : { ...start, openBrowser }, {
    env: process.env,
    timer: processTimer,
    logger,
    classifier: modelHost.classifier,
    ...(network === undefined ? {} : { network }),
    activity: windowActivity,
    models: modelHost.models,
    power: power.monitor,
    sendNotification: (message) => process.parentPort.postMessage(message),
    clearClassifierCache: () => void modelHost.clearCache(),
    postOsScope: (message) => process.parentPort.postMessage(message),
    onDamagedDatabase: () => {
      damaged = true;
    },
  });
  if (app === undefined) return damaged ? damagedHandlers : unavailableHandlers;
  closeDatabase = app.close;
  if (shuttingDown) requestShutdown();
  return withSignInNotices(
    {
      procedures: { ...emptyHandlers.procedures, ...app.handlers.procedures },
      subscriptions: { ...emptyHandlers.subscriptions, ...app.handlers.subscriptions },
    },
    start,
  );
};

// Release builds replace the flag with false, which drops the demo code and its fixtures.
const scale =
  typeof __POCHIMAIL_DEMO__ === "undefined" || __POCHIMAIL_DEMO__
    ? demoScale(process.env.POCHIMAIL_DEMO)
    : undefined;
const demoHandlers = async (scale: DemoScale): Promise<Handlers> => {
  const { createDemoHandlers } = await import("./demo-handlers.ts");
  return createDemoHandlers(scale, {
    env: process.env,
    timer: processTimer,
    logger,
    classifier: modelHost.classifier,
    power: power.monitor,
    activity: windowActivity,
    postMessage: (message) => process.parentPort.postMessage(message),
  });
};

const handlers: Promise<Handlers> =
  scale === undefined
    ? realHandlers().catch((cause: unknown) => {
        logger.error(`worker failed to start (${causeName(cause)})`, { operation: "start" });
        return unavailableHandlers;
      })
    : demoHandlers(scale).catch((cause: unknown) => {
        logger.error(`demo data failed to load (${causeName(cause)})`, { operation: "start" });
        return emptyHandlers;
      });

if (CLI_SOCKET_ENABLED)
  void started
    .then(async (start) => {
      const opened = await openCliServer({
        directory: dirname(start.databasePath),
        version: start.appVersion,
        handlers,
        logger,
        timer: processTimer,
        onIdle: () => process.parentPort.postMessage(CLI_IDLE),
      });
      if (shuttingDown) opened.close();
      else cli = opened;
    })
    .catch((cause: unknown) => {
      logger.error(`command line socket did not open (${causeName(cause)})`, {
        operation: "start",
      });
    });

acceptPorts(process.parentPort, (port) => {
  let dispose: (() => void) | undefined;
  let closed = false;
  void handlers.then((ready) => {
    if (closed) return;
    dispose = serveRpc(fromUtilityPort(port), logger, ready);
    port.start();
  });
  return () => {
    closed = true;
    dispose?.();
  };
});
