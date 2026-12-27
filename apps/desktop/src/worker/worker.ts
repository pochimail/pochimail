import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { createLogger } from "@pochimail/logger/logger";
import type { Timer } from "@pochimail/pipeline/event-batching";
import { causeName } from "#shared/cause-name.ts";
import {
  DEMO_PACED_PAGE_SIZE,
  type DemoScale,
  demoDocuments,
  demoFirstRun,
  demoScale,
  demoScanPaceMs,
  demoSignedOut,
} from "#shared/demo.ts";
import type { Handlers } from "#shared/ipc/server.ts";
import { serveRpc } from "#shared/ipc/server.ts";
import { UNAVAILABLE_STATUS } from "#shared/models-status.ts";
import { DEFAULT_APP_SETTINGS } from "#shared/settings.ts";
import { DATABASE_CLOSED } from "#shared/worker-shutdown.ts";
import { createWorkerApp } from "./app.ts";
import { createDemoFolderWriter, withDemoOsCalls } from "./demo-os-calls.ts";
import { createMainPowerMonitor } from "./environment/power-adapter.ts";
import { createWindowActivity } from "./environment/window-activity-adapter.ts";
import { createModelHostClient } from "./models/model-host-client.ts";
import { acceptPorts } from "./ports.ts";
import { withReconnectNotice } from "./reconnect-notice.ts";
import { createAccountsRuntime } from "./runtime/accounts-runtime.ts";
import { e2eNetwork, e2eOpenBrowser } from "./runtime/e2e-network.ts";
import { acceptStart, type WorkerStart } from "./start.ts";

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

let closeDatabase: (() => Promise<void>) | undefined;
let shuttingDown = false;
const requestShutdown = (): void => {
  shuttingDown = true;
  const close = closeDatabase;
  closeDatabase = undefined;
  const closed = close?.() ?? Promise.resolve();
  void closed
    .catch((cause: unknown) => {
      logger.error(`database did not close (${causeName(cause)})`);
    })
    .then(() => process.parentPort.postMessage(DATABASE_CLOSED));
};

const modelHost = createModelHostClient({ timer });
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
  modelHost.attach({
    post: (message) => port.postMessage(message),
    onMessage: (handler) => port.on("message", (portEvent) => handler(portEvent.data)),
    onClose: (handler) => port.on("close", handler),
    close: () => port.close(),
  });
  port.start();
});

const started = new Promise<WorkerStart>((resolve) => acceptStart(process.parentPort, resolve));

const undamagedStorage = () => ({ damaged: false });

const emptyHandlers: Handlers = {
  procedures: {
    "app.state": () => ({ status: "ready", hasConnectedAccount: false, needsReauth: [] }),
    "storage.state": undamagedStorage,
    "models.status": () => UNAVAILABLE_STATUS,
    "models.retry": () => undefined,
    "models.select": () => false,
    "models.verify": () => undefined,
    "models.delete": () => undefined,
    "accounts.list": () => [],
    "accounts.providers": () => ({ outlook: false }),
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

const withDemoConnect = (demo: Handlers, firstRun: boolean, signedOut: boolean): Handlers => {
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
      "storage.state": undamagedStorage,
      "accounts.list": list,
      "accounts.providers": () => ({ outlook: false }),
      "sync.now": async (input) =>
        (await list()).length > 0
          ? ((await demo.procedures["sync.now"]?.(input)) ?? { results: [] })
          : { results: [] },
      "app.state": async () => ({
        status: "ready" as const,
        hasConnectedAccount: (await list()).length > 0,
        needsReauth: signedOut
          ? (await list())
              .slice(-1)
              .map((account) => ({ accountId: account.id, provider: account.provider }))
          : [],
      }),
      "accounts.connect": async () => {
        const status = connected && removed.size === 0 ? "already-connected" : "connected";
        connected = true;
        removed.clear();
        const [first] = await list();
        return first === undefined
          ? { status: "failed" as const, reason: "unknown" as const }
          : { status, accountId: first.id };
      },
      "accounts.remove": async ({ accountId }) => {
        if (!(await list()).some((account) => account.id === accountId))
          return { status: "failed" as const, reason: "not-found" as const };
        removed.add(accountId);
        return { status: "removed" as const, remoteRevoked: true };
      },
    },
  };
};

const realHandlers = async (): Promise<Handlers> => {
  const start = await started;
  const network = e2eNetwork(process.env);
  const openBrowser = e2eOpenBrowser(process.env);
  let damaged = false;
  const app = createAccountsRuntime(openBrowser === undefined ? start : { ...start, openBrowser }, {
    env: process.env,
    timer,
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
  return withReconnectNotice(
    {
      procedures: { ...emptyHandlers.procedures, ...app.handlers.procedures },
      subscriptions: { ...emptyHandlers.subscriptions, ...app.handlers.subscriptions },
    },
    dirname(start.databasePath),
  );
};

const scale = demoScale(process.env.POCHIMAIL_DEMO);
const pageDelayMs = demoScanPaceMs(process.env.POCHIMAIL_DEMO_SCAN_PACE_MS);
const documentCount = demoDocuments(process.env.POCHIMAIL_DEMO_DOCUMENTS);
const paceOptions = {
  ...(pageDelayMs === undefined ? {} : { pageDelayMs, pageSize: DEMO_PACED_PAGE_SIZE }),
  ...(documentCount === undefined ? {} : { documents: documentCount }),
};
const demoHandlers = async (scale: DemoScale): Promise<Handlers> => {
  const { createFixtureAdapters } = await import("./fixture-adapters.ts");
  const home = await mkdtemp(join(tmpdir(), "pochimail-demo-"));
  const adapters = await createFixtureAdapters({
    scale,
    writer: createDemoFolderWriter(home),
    timer,
    logger,
    classifier: modelHost.classifier,
    newJobId: () => crypto.randomUUID(),
    ...paceOptions,
  });
  const app = createWorkerApp({ ...adapters, power: power.monitor, activity: windowActivity });
  const connectable = withDemoConnect(
    app.handlers,
    demoFirstRun(process.env.POCHIMAIL_DEMO_FIRST_RUN),
    demoSignedOut(process.env.POCHIMAIL_DEMO_SIGNED_OUT),
  );
  return withDemoOsCalls(connectable, home, (message) => process.parentPort.postMessage(message));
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
